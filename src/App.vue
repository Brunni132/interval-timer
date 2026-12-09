<script setup lang="ts">
import { Pause, Play, Settings as SettingsIcon, FastForward, Square } from 'lucide-vue-next';
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { beep, loadAudio, playMetronome, say } from './audio';
import { fetchExos, getSavedExos, type ExerciseConfig, type ExerciseList, type TimerSettingOption } from './exos';
import { makePeriodicTaskPlanner, timeInSeconds } from './util';
import { userSettings } from './UserSettings';
import Settings from './views/Settings.vue';
import { acquireWakeLock, releaseWakeLock } from './wakelock';


// Timer states
const enum TimerState {
	Idle,
	Running,
	Finished,
}

const state = ref<TimerState>(TimerState.Idle)
const timeLeftLabel = ref('')
const additionalInfo = ref([''])
const statusLine = ref('')
const bgColor = ref('')
const stateLabel = ref('')
const _isPaused = ref(true)

let timeLeft = 0
let nextExpectedTick = 0
let stepCounter = 0
let isSkipping = false

type ExitCallback = () => void
// Registered via onExit() while an exercise runs: called when that exercise ends.
let exerciseExitCallbacks: ExitCallback[] = []
// Registered via onExit() while the script itself loads: called when the script is replaced or the page unloads.
let scriptExitCallbacks: ExitCallback[] = []
// Collects the script-level callbacks of a script being loaded, until it is known to be valid.
let loadingScriptExitCallbacks: ExitCallback[] | null = null

const exerciseConfig = shallowRef<ExerciseConfig>({ settings: [], exos: [] })
const timerSettingsOptions = shallowRef<TimerSettingOption[]>([])
let iterator: Generator<any, void, unknown>
const timer = makePeriodicTaskPlanner()

const settingsOpen = ref(false)
const settingsButton = ref<HTMLButtonElement | null>(null)
const settingsView = ref<InstanceType<typeof Settings> | null>(null)
let resumeAfterSettings = false
let hasBackGuard = Boolean(window.history.state?.intervalTimerBackGuard)

function resolveScriptSettings(source: ExerciseConfig['settings']) {
	const options = typeof source === 'function' ? source() : source
	if (!Array.isArray(options)) {
		throw new Error('Exercise settings must be an array or a function that returns an array.')
	}
	return options
}

function applyScriptSettings(source: ExerciseConfig['settings'], initializing = false) {
	let options = resolveScriptSettings(source)
	if (initializing && typeof source === 'function' && options.some(setting => setting.values !== undefined)) {
		// Let the function read the newly defined values when building dependent options.
		userSettings.applySettings(options)
		try {
			options = resolveScriptSettings(source)
		} catch (error) {
			userSettings.applySettings(timerSettingsOptions.value)
			throw error
		}
	}
	userSettings.applySettings(options)
	timerSettingsOptions.value = [...options]
}

function refreshScriptSettings() {
	try {
		applyScriptSettings(exerciseConfig.value.settings)
	} catch (error) {
		timerSettingsOptions.value = [...timerSettingsOptions.value]
		console.error(error)
		alert(`Could not refresh exercise settings: ${error}`)
	}
}

async function loadExos() {
	try {
		const savedCode = getSavedExos()
		const code = savedCode ?? await fetchExos()
		const run = new Function(
			'beep', 'say', 'hold', 'step', 'tick', 'skipping', 'setLine', 'settings', 'onExit',
			`"use strict";\n${code}`,
		)
		loadingScriptExitCallbacks = []
		const result: ExerciseConfig | ExerciseList = run(
			beep, say, hold, step, playMetronome, skipping, setLine, userSettings.settings, onExit,
		)

		if (savedCode !== null && Array.isArray(result)) {
			localStorage.clear()
			alert('Exercise settings were migrated. Your saved code and preferences were cleared. The page will now reload.')
			window.location.reload()
			return true
		}

		if (Array.isArray(result) || !Array.isArray(result?.exos)) {
			throw new Error('Exercise code must return a settings definition and an exos array.')
		}
		applyScriptSettings(result.settings, true)

		// The new script replaces the previous one: end its exercise and let it clean up.
		const newScriptExitCallbacks = loadingScriptExitCallbacks
		loadingScriptExitCallbacks = null
		await resetUi()
		runExitCallbacks(scriptExitCallbacks)
		scriptExitCallbacks = newScriptExitCallbacks

		exerciseConfig.value = result
		return true
	}
	catch (e: unknown) {
		loadingScriptExitCallbacks = null
		console.error(e)
		alert(`The code cannot be compiled ${e}`)
		return false
	}
}

const isPaused = computed({
	get() { return _isPaused.value },
	async set(paused: boolean) {
		if (_isPaused.value === paused) return

		_isPaused.value = paused

		if (paused) {
			timer.cancel()
			await releaseWakeLock()
		}
		else {
			nextExpectedTick = timeInSeconds() + 1
			timer.planAsyncEvery(1, timerFunction, false)
			await acquireWakeLock()
		}
	}
})

function openSettings() {
	guardBrowserBack()
	resumeAfterSettings = state.value === TimerState.Running && !isPaused.value
	isPaused.value = true
	refreshScriptSettings()
	settingsOpen.value = true
}

async function closeSettings(codeSaved = false) {
	if (codeSaved && !await loadExos()) return

	settingsOpen.value = false
	if (resumeAfterSettings && state.value === TimerState.Running) {
		isPaused.value = false
	}
	resumeAfterSettings = false
	await nextTick()
	settingsButton.value?.focus({ preventScroll: true })
}

function guardBrowserBack() {
	if (hasBackGuard) return

	// Add a same-page entry so Back reaches the app before leaving the page.
	window.history.pushState({ ...window.history.state, intervalTimerBackGuard: true }, '')
	hasBackGuard = true
}

function onBrowserBack(event: PopStateEvent) {
	const leftGuard = hasBackGuard
	hasBackGuard = Boolean(event.state?.intervalTimerBackGuard)
	if (!leftGuard || hasBackGuard) return

	if (settingsOpen.value) {
		window.history.forward()
		settingsView.value?.goBack()
	} else if (state.value === TimerState.Running) {
		const wasPlaying = !isPaused.value
		isPaused.value = true
		if (window.confirm('Stop this exercise and return to the exercise list?')) {
			void resetUi()
		} else {
			// Restore the existing entry so the next Back reaches the app again.
			window.history.forward()
			if (wasPlaying) isPaused.value = false
		}
	} else {
		window.history.back()
	}
}

function step() {
	stepCounter += 1
	isSkipping = false
}

async function advanceOneSecond() {
	try {
		const programFinished = iterator.next().done
		if (programFinished) {
			say('exercise finished')
			await resetUi()
		}
		return programFinished
	}
	catch (e: unknown) {
		await resetUi()
		console.error(e)
		alert(`An error occurred while running the program ${e}`)
		return true
	}
}

async function timerFunction() {
	// Late?
	while (timeInSeconds() - nextExpectedTick > 1) {
		nextExpectedTick += 1
		if (await advanceOneSecond()) return
	}

	// Early?
	if (timeInSeconds() - nextExpectedTick < -1) {
		return
	}

	nextExpectedTick += 1
	await advanceOneSecond()
}

async function startExercise(generator: Generator<any, void, unknown>) {
	guardBrowserBack()
	await resetUi()

	additionalInfo.value = ['seconds remaining']
	statusLine.value = ''
	state.value = TimerState.Running
	iterator = generator
	if (!await advanceOneSecond()) {
		isPaused.value = false
	}
}

async function resetUi() {
	runExitCallbacks(exerciseExitCallbacks)
	state.value = TimerState.Idle
	bgColor.value = 'emerald-900'
	stateLabel.value = 'Interval Timer'
	timeLeft = 0
	timeLeftLabel.value = '0'
	isPaused.value = true
}

async function skipStep() {
	isSkipping = true
	// setMute(true)
	while (isSkipping) {
		if (await advanceOneSecond()) {
			isSkipping = false
			return
		}
	}
	// setMute(false)

	// Advance last second
	if (!isPaused.value) {
		nextExpectedTick = timeInSeconds() + 1
		timer.planAsyncEvery(1, timerFunction, false)
	}
}

interface HoldOptions {
	secs: number | (() => number)
	bg: string
	label: string
	onTick?: (timeLeft: number, total: number) => void
}

function *hold({ secs, bg, label, onTick }: HoldOptions) {
	const duration = typeof secs === 'function' ? secs : () => secs
	let elapsed = 0
	bgColor.value = bg
	stateLabel.value = label
	timeLeftLabel.value = String(duration() - elapsed)

	while (elapsed < duration()) {
		if (onTick) onTick(duration() - elapsed, duration())
		yield

		elapsed += 1
		timeLeftLabel.value = String(duration() - elapsed)
	}
}

/**
 * Script API: registers a callback called when the script is closed.
 * - Called inside an exercise: runs when that exercise finishes, is stopped or fails,
 *   when the script is reloaded, or when the page is closed/reloaded.
 * - Called at the top level of the script: runs when the script is reloaded
 *   or when the page is closed/reloaded.
 */
function onExit(callback: ExitCallback) {
	if (typeof callback !== 'function') {
		throw new TypeError('onExit expects a function.')
	}
	if (loadingScriptExitCallbacks) loadingScriptExitCallbacks.push(callback)
	else if (state.value === TimerState.Running) exerciseExitCallbacks.push(callback)
	else scriptExitCallbacks.push(callback)
}

function runExitCallbacks(callbacks: ExitCallback[]) {
	// Empty the list first so that each callback runs only once, even if one of them throws.
	for (const callback of callbacks.splice(0)) {
		try {
			callback()
		} catch (error) {
			console.error('Error in onExit callback', error)
		}
	}
}

function onPageHide() {
	runExitCallbacks(exerciseExitCallbacks)
	runExitCallbacks(scriptExitCallbacks)
}

function skipping() {
	return isSkipping
}

function setLine(lineNo: number | 'status' | 'counter', text: string) {
	if (lineNo === 'status') {
		statusLine.value = text
		return
	}
	if (lineNo === 'counter') {
		timeLeftLabel.value = text
		return
	}
	while (lineNo >= additionalInfo.value.length) {
		additionalInfo.value.push('')
	}
	additionalInfo.value[lineNo] = text
}

function onKeyDown(e: KeyboardEvent) {
	if (settingsOpen.value) return

	if (e.code === 'Space' || e.code == 'KeyP') {
		e.preventDefault()

		if (state.value !== TimerState.Idle && state.value !== TimerState.Finished) {
			isPaused.value = !isPaused.value
		}
	}
	else if (e.code === 'KeyN') {
		e.preventDefault()

		if (state.value !== TimerState.Idle && state.value !== TimerState.Finished) {
			skipStep()
		}
	}
	else if (e.code === 'KeyS') {
		e.preventDefault()

		resetUi()
	}
}

onMounted(async () => {
	window.addEventListener('popstate', onBrowserBack)
	window.addEventListener('pagehide', onPageHide)
	await resetUi()
	if (!await loadExos()) openSettings()
	await loadAudio()

	window.addEventListener('keydown', onKeyDown)
});

onUnmounted(async () => {
	window.removeEventListener('popstate', onBrowserBack)
	window.removeEventListener('pagehide', onPageHide)
	window.removeEventListener('keydown', onKeyDown)
	isPaused.value = true
});
</script>

<template>
	<div :inert="settingsOpen" :class="`min-h-dvh w-full overflow-x-hidden flex flex-col items-center justify-center transition-colors duration-500 text-white bg-${bgColor} px-4 py-8 sm:p-8`">
		<div class="max-w-md w-full min-w-0 text-center space-y-8 shrink-0">
			<div class="flex w-full items-center gap-3">
				<!-- Spacer balancing the settings button so the title stays centered -->
				<div class="h-10 w-10 shrink-0" aria-hidden="true"></div>
				<h1 class="min-w-0 flex-1 break-words text-3xl font-bold tracking-tight uppercase opacity-80 sm:text-4xl">
					{{ stateLabel }}
				</h1>

				<button
					ref="settingsButton"
					type="button"
					aria-label="Open settings"
					class="shrink-0 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/30 hover:bg-white/10 text-white active:scale-95 transition"
					@click="openSettings">
					<SettingsIcon class="h-5 w-5" />
				</button>
			</div>

			<div class="relative" v-if="state !== TimerState.Idle && state !== TimerState.Finished">
				<div class="text-[min(12rem,40vw)] font-black leading-none tabular-nums drop-shadow-2xl">
					{{ timeLeftLabel }}
				</div>
				<div v-for="line in additionalInfo" class="text-xl font-medium opacity-60">
					<!-- Non-breaking space keeps empty lines at full line height -->
					{{ line || ' ' }}
				</div>
			</div>

			<div v-if="state === TimerState.Idle || state === TimerState.Finished" class="pt-8 flex w-full flex-col items-center gap-4">
				<button
					v-for="exo of exerciseConfig.exos"
					@click="startExercise(exo[1]())"
					class="max-w-full px-7 py-3 bg-white text-black font-bold rounded-full break-words hover:scale-105 active:scale-95 transition-transform shadow-xl [font-variant-caps:small-caps] tracking-widest">
					{{ exo[0] }}
				</button>

				<!-- <button
					@click="settingsOpen = true"
					class="px-8 py-4 bg-white text-black font-bold rounded-full hover:scale-105 active:scale-95 transition-transform shadow-xl uppercase tracking-widest">
					Customize…
				</button> -->
			</div>

			<div v-else class="pt-8 flex justify-center gap-4">
				<button
					@click="isPaused = !isPaused"
					class="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform shadow-xl"
					:title="isPaused ? 'Resume' : 'Pause'"
					:aria-label="isPaused ? 'Resume timer' : 'Pause timer'"
				>
					<Play v-if="isPaused" class="h-7 w-7 fill-current" aria-hidden="true" />
					<Pause v-else class="h-7 w-7 fill-current" aria-hidden="true" />
				</button>

				<button
					@click="skipStep()"
					class="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/30 text-white hover:bg-white/10 active:scale-95 transition"
					title="Skip"
					aria-label="Skip step"
				>
					<FastForward class="h-7 w-7 fill-current" aria-hidden="true" />
				</button>

				<button
					@click="resetUi()"
					class="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/30 text-white hover:bg-white/10 active:scale-95 transition"
					title="Stop"
					aria-label="Stop timer"
				>
					<Square class="h-7 w-7 fill-current" aria-hidden="true" />
				</button>
			</div>

			<div
				v-if="statusLine && state !== TimerState.Idle && state !== TimerState.Finished"
				class="text-lg font-medium opacity-60 break-words">
				{{ statusLine }}
			</div>

			<!-- <div v-if="state === TimerState.Idle" class="text-white/60 text-sm max-w-xs mx-auto">
				<p>10s Prepare (Sky Blue)</p>
				<p>8x [6s Work (Red) + 3s Rest (Green)]</p>
				<p>2m Break (Purple)</p>
			</div> -->
		</div>
	</div>
	<Transition name="settings-overlay">
		<div
			v-if="settingsOpen"
			role="dialog"
			aria-modal="true"
			aria-labelledby="settings-title"
			class="fixed inset-0 z-50 overflow-hidden bg-zinc-900/50 backdrop-blur-md"
		>
			<Settings
				ref="settingsView"
				:timer-settings-options="timerSettingsOptions"
				@change="refreshScriptSettings"
				@close="closeSettings"
			/>
		</div>
	</Transition>
</template>

<style>
body {
	margin: 0;
}

.settings-overlay-enter-active,
.settings-overlay-leave-active {
	transition: background-color 280ms ease, backdrop-filter 280ms ease;
}

.settings-overlay-enter-from,
.settings-overlay-leave-to {
	background-color: transparent;
	backdrop-filter: blur(0);
}

.settings-overlay-leave-active {
	pointer-events: none;
}

/* Hide the settings content as soon as closing starts; only the blur fades out. */
.settings-overlay-leave-active > * {
	visibility: hidden;
}

@media (prefers-reduced-motion: reduce) {
	.settings-overlay-enter-active,
	.settings-overlay-leave-active {
		transition: none;
	}
}
</style>
