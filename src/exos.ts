export interface TimerSettingOption {
	key: string
	label: string
	options: string[]
	values?: unknown[]
	default: number | string
}

export type ExerciseList = [string, () => Generator<number, void, unknown>][]

export interface ExerciseConfig {
	settings: TimerSettingOption[] | (() => TimerSettingOption[])
	exos: ExerciseList
}

export function getSavedExos() {
	return localStorage.getItem('exos2') || null
}

export async function fetchExos() {
	const savedConfig = getSavedExos()
	if (savedConfig) return savedConfig

	const base = new URL('.', window.location.href).pathname
	const response = await fetch(`${base}defaultExos.js`)
	if (!response.ok) throw new Error(`Failed to load ${base}assets/exos.js`);

	return await response.text()
}

export function updateExos(code: string) {
	localStorage.setItem('exos2', code)
}
