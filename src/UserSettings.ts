import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, unknown> = Object.create(null)
	private definitions = new Map<string, TimerSettingOption>()
	readonly settings = new Proxy(this.saved, {
		get: (saved, key) => {
			const value = Reflect.get(saved, key)
			const definition = this.definitions.get(String(key))
			return definition && !(definition.values ?? definition.options).includes(value)
				? definition.default
				: value
		},
		set: (saved, key, value) => {
			Reflect.set(saved, key, value)
			localStorage.setItem('settings', JSON.stringify(saved))
			return true
		},
	})

	constructor() {
		try {
			Object.assign(this.saved, JSON.parse(localStorage.getItem('settings') ?? '{}'))
		} catch {
			// Start with empty settings if the stored JSON is malformed.
		}
	}

	applySettings(settings: TimerSettingOption[]) {
		this.definitions = new Map(settings.map(setting => [setting.key, setting]))
	}
}

export const userSettings = new UserSettings()
