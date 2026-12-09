import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, number | undefined> = Object.create(null)
	private definitions = new Map<string, TimerSettingOption>()
	readonly settings = new Proxy<Record<string, unknown>>(Object.create(null), {
		get: (_, key) => {
			if (typeof key !== 'string') return undefined

			const definition = this.definitions.get(key)
			const index = this.getIndex(key)
			if (!definition || index === undefined) return undefined
			return definition.values ? definition.values[index] : index
		},
		set: () => false,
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

	getIndex(key: string) {
		const saved = this.saved[key]
		if (typeof saved === 'number') return saved

		const definition = this.definitions.get(key)
		if (!definition) return
		const { options, default: defaultValue } = definition
		const index = typeof defaultValue === 'string' ? options.indexOf(defaultValue) : defaultValue
		if (Number.isInteger(index) && index >= 0 && index < options.length) return index
	}

	setIndex = (key: string, index: number) => {
		this.saved[key] = index
		localStorage.setItem('settings', JSON.stringify(this.saved))
	}
}

export const userSettings = new UserSettings()
