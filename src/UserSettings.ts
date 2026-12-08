import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, number | undefined> = Object.create(null)
	readonly values: Record<string, number | undefined> = Object.create(null)

	constructor() {
		try {
			Object.assign(this.saved, JSON.parse(localStorage.getItem('settings') ?? '{}'))
		} catch {
			// Start with empty settings if the stored JSON is malformed.
		}
		for (const [key, index] of Object.entries(this.saved)) {
			if (typeof index === 'number' && Number.isInteger(index) && index >= 0) this.values[key] = index
		}
	}

	applySettings(settings: TimerSettingOption[]) {
		for (const key of Object.keys(this.values)) delete this.values[key]
		for (const setting of settings) {
			this.values[setting.key] = this.selectedIndex(setting)
		}
	}

	private selectedIndex({ key, options, default: defaultValue }: TimerSettingOption) {
		const saved = this.saved[key]
		if (typeof saved === 'number' && Number.isInteger(saved) && saved >= 0 && saved < options.length) return saved
		const index = typeof defaultValue === 'string' ? options.indexOf(defaultValue) : defaultValue
		if (Number.isInteger(index) && index >= 0 && index < options.length) return index
	}

	set(key: string, index: number) {
		this.saved[key] = index
		this.values[key] = index
		localStorage.setItem('settings', JSON.stringify(this.saved))
	}
}

export const userSettings = new UserSettings()
