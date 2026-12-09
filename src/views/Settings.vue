<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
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
const configError = ref<string | null>(null);
const volume = ref(1)

const props = defineProps<{ timerSettingsOptions: TimerSettingOption[] }>()

const timerSettings = ref<Record<string, number | undefined>>({})
watch(() => props.timerSettingsOptions, (options) => {
	timerSettings.value = Object.fromEntries(options.map(({ key }) => [key, userSettings.getIndex(key)]))
}, { immediate: true })

const extensions = [javascript(), oneDark]

const emit = defineEmits<{
	(e: 'change'): void
	(e: 'close', codeSaved?: boolean): void
}>()

function goBack() {
	const savedCode = getSavedExos() ?? loadedCode
	if (exosText.value === savedCode.replace(/\r\n?/g, '\n')) {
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

function clearData() {
	if (!window.confirm('Clear all saved data for this site, including exercise code and preferences, and reload the page?')) return

	localStorage.clear()
	window.location.reload()
}

onMounted(async () => {
  backButton.value?.focus({ preventScroll: true })
  volume.value = getVolume()
  loadedCode = await fetchExos()
  exosText.value = loadedCode.replace(/\r\n?/g, '\n')
})
</script>

<template>
  <div class="flex h-full flex-col overflow-y-auto overscroll-contain text-white">
	<div class="mx-auto my-auto flex h-full min-h-min max-h-[48rem] w-full max-w-2xl shrink-0 flex-col gap-8 p-4 sm:p-8">
	  <div class="flex shrink-0 items-center gap-3 sm:gap-5">
		<button
			ref="backButton"
			type="button"
			@click="goBack"
			class="inline-flex items-center gap-2 rounded-full bg-zinc-700 px-5 py-3 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 hover:bg-zinc-600 active:scale-95">
			<ChevronLeft class="h-5 w-5" aria-hidden="true" />
			Back
		</button>
		<h1 id="settings-title" class="text-3xl font-bold tracking-tight uppercase opacity-80 sm:text-4xl">Settings</h1>
	  </div>

	  <div class="flex flex-1 flex-col gap-4 text-left">
			<div
				v-for="setting in timerSettingsOptions"
				:key="setting.key"
				role="group"
				:aria-labelledby="setting.key + '-label'"
				class="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1"
			>
				<span :id="setting.key + '-label'" class="whitespace-nowrap">{{ setting.label }}</span>
				<div class="ml-auto flex flex-wrap justify-end gap-1 sm:gap-2">
					<button
						v-for="(option, index) in setting.options"
						:key="index"
						type="button"
						:aria-pressed="timerSettings[setting.key] === index"
						:class="timerSettings[setting.key] === index ? 'bg-blue-700' : 'bg-zinc-700 hover:bg-zinc-600'"
						class="min-h-12 min-w-14 rounded-full px-3 text-base font-bold text-white shadow-xl transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:min-w-20 sm:px-4"
						@click="userSettings.setIndex(setting.key, index); timerSettings[setting.key] = index; emit('change')"
					>{{ option }}</button>
				</div>
			</div>
		<div class="flex shrink-0">
			<span>Volume</span>
			<input
				type="range"
				v-model.number="volume"
				min="0"
				max="1.5"
				step="0.05"
				class="mx-4 w-full accent-blue-600"
				@change="updateVolume(volume); say('work')" />
			<span>{{ Math.round(volume * 100) }}%</span>
		</div>

		<div class="flex min-h-40 flex-1 flex-col gap-3">
		  <button
			type="button"
			:aria-expanded="codeExpanded"
			aria-controls="exercise-code"
			class="flex shrink-0 items-center gap-2 rounded-xl bg-zinc-800 px-4 py-3 text-left font-semibold hover:bg-zinc-700"
			@click="codeExpanded = !codeExpanded"
		  >
			<ChevronDown class="h-5 w-5 shrink-0" :class="{ '-rotate-90': !codeExpanded }" aria-hidden="true" />
			Customize exercises code
		  </button>
		  <div id="exercise-code" v-show="codeExpanded" class="flex min-h-0 flex-1 flex-col gap-2">
			<div class="relative min-h-0 flex-1 min-h-[320px]">
				<div class="absolute inset-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-950 shadow-2xl">
					<codemirror
					  v-model="exosText"
					  placeholder="Code goes here..."
					  :style="{ height: '100%' }"
					  :autofocus="false"
					  :indent-with-tab="true"
					  :tab-size="2"
					  :extensions="extensions"
					  @change="configError = null"
					/>
				</div>
			</div>

			<div v-if="configError" class="flex shrink-0 items-center gap-2 text-xs font-medium text-red-400">
			<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
			{{ configError }}
			</div>
		  </div>
		</div>
		<div class="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1">
			<span>Clear all saved data and start fresh</span>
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

	  <!-- <div class="bg-white/5 rounded-xl p-6 text-sm text-white/40 space-y-2">
		<h3 class="text-white/60 font-bold uppercase tracking-wider text-xs">Configuration Guide</h3>
		<p><code class="text-sky-400">volume</code>: Number between 0.0 and 1.0. Controls all audio output.</p>
		<p><code class="text-purple-400">prepareDuration</code>: Number of seconds for the initial preparation phase.</p>
	  </div> -->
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
