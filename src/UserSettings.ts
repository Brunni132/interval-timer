import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, number | undefined> = Object.create(null)
	private defaults: Record<string, number | undefined> = Object.create(null)
	readonly values = new Proxy(this.saved, {
		get: (target, key) => {
			const saved = Reflect.get(target, key)
			return typeof saved === 'number' ? saved : Reflect.get(this.defaults, key)
		},
		set: (target, key, index) => {
			Reflect.set(target, key, index)
			localStorage.setItem('settings', JSON.stringify(this.saved))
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
		this.defaults = Object.create(null)
		for (const { key, options, default: defaultValue } of settings) {
			const index = typeof defaultValue === 'string' ? options.indexOf(defaultValue) : defaultValue
			if (Number.isInteger(index) && index >= 0 && index < options.length) this.defaults[key] = index
		}
	}
}

export const userSettings = new UserSettings()
