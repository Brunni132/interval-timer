# Fully programmable interval timer

Try it at http://mobile-dev.ch/products/interval-timer

Exercise scripts return an object with `settings` and `exos`. The `exos` array contains `['exercise name', generator function]` pairs.

The available API functions are `beep(frequency)` and `say('text')`.

Use `yield* hold({ secs, bg, label, onTick })` to start a section.
Pass a number of seconds or a function that returns it. The function runs once when the section starts.
The optional `onTick` callback receives the remaining seconds and the section's total duration.

The following example exposes 2 "exercises", one is a 1-minute break, and the other has 2 sets of 10 reps of
7-second work + 3-second rest:

```js
return {
	settings: [],
	exos: [
		['2 rounds, 10 reps 7+3 secs', function*() {
			for (let round = 1; round <= 2; round++) {
				say('prepare')
				yield* hold({ secs: 10, bg: 'blue-500', label: `Prepare (Round ${round}/2)` })

				for (let set = 1; set <= 10; set++) {
					say('work')
					yield* hold({ secs: 7, bg: 'red-500', label: `Work ${set}/10` })

					say('rest')
					yield* hold({ secs: 3, bg: 'green-500', label: `Rest ${set}/10` })
				}
			}
		}],
		['1 min break', function*() {
			say('break')
			yield* hold({
				secs: 60,
				bg: 'purple-500',
				label: 'Break',
				onTick(remaining) {
					if (remaining === 1) {
						beep(880)
					} else if (remaining <= 5) {
						beep(440)
					}
				},
			})
		}],
	],
}
```

# Notes :
* The voice samples have been generated using `2402 - robert-🇬🇧united kingdom male voice` on https://ttsmaker.com/

## Run Locally

**Prerequisites:**  Node.js

1. Install dependencies:
	 `npm install`
3. Run the app:
	 `npm run dev`

