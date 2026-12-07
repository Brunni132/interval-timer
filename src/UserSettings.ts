import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, string | undefined> = Object.create(null)
	readonly values: Record<string, string | undefined> = Object.create(null)

	constructor() {
		try {
			Object.assign(this.saved, JSON.parse(localStorage.getItem('settings') ?? '{}'))
		} catch {
			// Start with empty settings if the stored JSON is malformed.
		}
		Object.assign(this.values, this.saved)
	}

	applySettings(settings: TimerSettingOption[]) {
		for (const key of Object.keys(this.values)) delete this.values[key]
		Object.assign(this.values, this.saved)
		for (const { key, default: defaultValue } of settings) {
			this.values[key] ??= defaultValue
		}
	}

	set(key: string, value: string) {
		this.saved[key] = value
		this.values[key] = value
		localStorage.setItem('settings', JSON.stringify(this.saved))
	}
}

export const userSettings = new UserSettings()
