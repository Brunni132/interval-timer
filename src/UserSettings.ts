import type { TimerSettingOption } from './exos'

export class UserSettings {
	private readonly saved: Record<string, unknown> = Object.create(null)
	// Non-persisted values set by the current script instance; they take precedence over saved ones.
	private overrides: Record<string, unknown> = Object.create(null)
	private definitions = new Map<string, TimerSettingOption>()

	/** Read-only view of the settings, as exposed to the script. */
	readonly settings: Readonly<Record<string, any>> = new Proxy(this.saved, {
		get: (saved, key) => {
			const value = Object.hasOwn(this.overrides, key) ? this.overrides[key as string] : Reflect.get(saved, key)
			const definition = this.definitions.get(String(key))
			return definition && !(definition.values ?? definition.options).includes(value)
				? definition.default
				: value
		},
		set: () => {
			throw new TypeError('settings is read-only. Use setSettings({ key: value }, persist) instead.')
		},
		deleteProperty: () => {
			throw new TypeError('settings is read-only. Use setSettings({ key: value }, persist) instead.')
		},
	})

	constructor() {
		try {
			Object.assign(this.saved, JSON.parse(localStorage.getItem('settings') ?? '{}'))
		} catch {
			// Start with empty settings if the stored JSON is malformed.
		}
	}

	/**
	 * Assigns several settings at once.
	 * With `persist`, they are saved (and replace any temporary value for the same keys);
	 * otherwise they only apply until the script is reloaded.
	 */
	setSettings(values: Record<string, unknown>, persist = false) {
		if (persist) {
			for (const key of Object.keys(values)) delete this.overrides[key]
			Object.assign(this.saved, values)
			localStorage.setItem('settings', JSON.stringify(this.saved))
		} else {
			Object.assign(this.overrides, values)
		}
	}

	/** Whether the setting currently has a temporary (non-persisted) value. */
	isTemporary(key: string) {
		return Object.hasOwn(this.overrides, key)
	}

	clearTemporarySettings() {
		this.overrides = Object.create(null)
	}

	applySettings(settings: TimerSettingOption[]) {
		this.definitions = new Map(settings.map(setting => [setting.key, setting]))
	}
}

export const userSettings = new UserSettings()
