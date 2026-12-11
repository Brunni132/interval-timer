<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ChevronDown, ChevronLeft } from 'lucide-vue-next'
import { Codemirror } from 'vue-codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import { fetchExos, getSavedExos, updateExos, type TimerSettingOption } from '../exos'
import { getVolume, say, updateVolume } from '../audio';
import { userSettings } from '../UserSettings'

const exosText = ref('')
const codeExpanded = ref(false)
const backButton = ref<HTMLButtonElement | null>(null)
const saveDialog = ref<HTMLDialogElement | null>(null)
let loadedCode = ''
const volume = ref(1)

defineProps<{ timerSettingsOptions: TimerSettingOption[] }>()

const extensions = [javascript(), oneDark]

const emit = defineEmits<{
	(e: 'change'): void
	(e: 'close', codeSaved?: boolean): void
}>()

const normalizeNewlines = (code: string) => code.replace(/\r\n?/g, '\n')

function goBack() {
	if (exosText.value === normalizeNewlines(getSavedExos() ?? loadedCode)) {
		emit('close')
		return
	}

	saveDialog.value?.showModal()
}

defineExpose({ goBack })

function finishEditing(save: boolean) {
	if (save) updateExos(exosText.value)
	saveDialog.value?.close()
	emit('close', save)
}

function optionClass(key: string, value: unknown) {
	if (userSettings.settings[key] !== value) return 'bg-zinc-700 hover:bg-zinc-600'
	return userSettings.isTemporary(key) ? 'bg-amber-800' : 'bg-blue-700'
}

function selectOption(key: string, value: unknown) {
	// A setting changed temporarily by the running exercise stays temporary.
	userSettings.setSettings({ [key]: value }, !userSettings.isTemporary(key))
	emit('change')
}

function clearData() {
	if (!window.confirm('Clear all saved data for this site, including exercise code and preferences, and reload the page?')) return

	localStorage.clear()
	window.location.reload()
}

onMounted(async () => {
  backButton.value?.focus({ preventScroll: true })
  volume.value = getVolume()
  loadedCode = await fetchExos()
  exosText.value = normalizeNewlines(loadedCode)
})
</script>

<template>
  <div class="h-full w-full overflow-x-hidden overflow-y-auto overscroll-contain touch-pan-y text-white">
	<div class="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-8 p-4 sm:p-8">
	  <div class="flex items-center gap-3 sm:gap-5">
		<button
			ref="backButton"
			type="button"
			@click="goBack"
			class="inline-flex items-center gap-2 rounded-full bg-zinc-700 px-5 py-3 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 hover:bg-zinc-600 active:scale-95">
			<ChevronLeft class="h-5 w-5" aria-hidden="true" />
			Back
		</button>
		<h1 id="settings-title" class="min-w-0 break-words text-3xl font-bold tracking-tight uppercase opacity-80 sm:text-4xl">Settings</h1>
	  </div>

	  <div class="flex min-w-0 flex-col gap-4 text-left">
			<div
				v-for="setting in timerSettingsOptions"
				:key="setting.key"
				role="group"
				:aria-labelledby="setting.key + '-label'"
				class="flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1"
			>
				<span :id="setting.key + '-label'" class="min-w-0 break-words">{{ setting.label }}</span>
				<div class="ml-auto flex min-w-0 max-w-full flex-wrap justify-end gap-1 sm:gap-2">
					<button
						v-for="(value, index) in setting.values ?? setting.options"
						:key="index"
						type="button"
						:aria-pressed="userSettings.settings[setting.key] === value"
						:class="optionClass(setting.key, value)"
						class="min-h-12 min-w-14 rounded-full px-3 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:min-w-20 sm:px-4"
						:title="userSettings.isTemporary(setting.key) ? 'Changed for this exercise only' : undefined"
						@click="selectOption(setting.key, value)"
					>{{ setting.options[index] }}</button>
				</div>
			</div>
		<div class="flex min-w-0 items-center">
			<span>Volume</span>
			<input
				type="range"
				v-model.number="volume"
				min="0"
				max="1.5"
				step="0.05"
				class="mx-4 min-w-0 flex-1 accent-blue-600"
				@change="updateVolume(volume); say('work')" />
			<span class="w-12 shrink-0 text-right tabular-nums">{{ Math.round(volume * 100) }}%</span>
		</div>

		<div class="flex min-w-0 flex-col">
		  <button
			type="button"
			:aria-expanded="codeExpanded"
			aria-controls="exercise-code"
			class="flex items-center gap-2 rounded-xl bg-zinc-800 px-4 py-3 text-left font-semibold hover:bg-zinc-700"
			:class="{ 'rounded-b-none': codeExpanded }"
			@click="codeExpanded = !codeExpanded"
		  >
			<ChevronDown class="h-5 w-5 shrink-0" :class="{ '-rotate-90': !codeExpanded }" aria-hidden="true" />
			Customize exercises code
		  </button>
		  <div
			id="exercise-code"
			v-show="codeExpanded"
			class="h-[70dvh] min-h-[320px] overflow-hidden rounded-b-xl border border-white/10 bg-zinc-950 shadow-2xl"
		  >
			<codemirror
			  v-model="exosText"
			  placeholder="Code goes here..."
			  :style="{ height: '100%' }"
			  :indent-with-tab="true"
			  :tab-size="2"
			  :extensions="extensions"
			/>
		  </div>
		</div>
		<div class="flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1">
			<span class="min-w-0 break-words">Clear all saved data and start fresh</span>
			<button
				type="button"
				class="ml-auto min-h-12 rounded-full bg-red-700 px-4 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 hover:bg-red-600 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
				@click="clearData"
			>Clear data</button>
		</div>
	  </div>

	  <dialog
		ref="saveDialog"
		aria-labelledby="save-dialog-title"
		class="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-white/10 bg-zinc-900 p-6 text-white shadow-2xl backdrop:bg-black/60"
	  >
		<h2 id="save-dialog-title" class="text-xl font-bold">Save changes to the exercise code?</h2>
		<div class="mt-6 flex flex-wrap justify-end gap-2">
			<button type="button" autofocus class="rounded-full bg-zinc-700 px-4 py-2 font-bold shadow-xl transition-transform hover:scale-105 hover:bg-zinc-600 active:scale-95" @click="saveDialog?.close()">
				Keep editing
			</button>
			<button type="button" class="rounded-full bg-zinc-700 px-4 py-2 font-bold shadow-xl transition-transform hover:scale-105 hover:bg-zinc-600 active:scale-95" @click="finishEditing(false)">
				Discard
			</button>
			<button type="button" class="rounded-full bg-blue-700 px-4 py-2 font-bold shadow-xl transition-transform hover:scale-105 hover:bg-blue-600 active:scale-95" @click="finishEditing(true)">
				Save
			</button>
		</div>
	  </dialog>

	</div>
  </div>
</template>

<style>
/* Codemirror overrides */
.cm-editor {
  background: transparent !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 14px;
}

.cm-scroller {
  overscroll-behavior: contain;
  padding: 10px;
}

.cm-focused {
  outline: none !important;
}
</style>
