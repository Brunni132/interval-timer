function announceLast(seconds) {
	return (timeLeft, total) => {
		// if (timeLeft >= 1 && timeLeft <= seconds) beep(440);
		if (timeLeft >= 1 && timeLeft <= seconds) say(String(timeLeft));
	};
}

function* sayAndHold(soundName, seconds, bgCol, label, onTick) {
	say(soundName)
	yield* hold(seconds, bgCol, label, onTick)
}

function printSets(elapsed, repTime) {
	// Add a 5 second pause between reps
	const cycle = params.repsPerCycle * repTime + params.timeSignature;
	const completedCycles = Math.floor(elapsed / cycle);
	const repsInCycle = Math.min((elapsed % cycle) / repTime, params.repsPerCycle);
	const series = completedCycles * params.repsPerCycle + repsInCycle;

	return `${repTime} sec sets: ~${series.toFixed(1)}`
}

function metronomeTick10(timeLeft, total) {
	if (skipping()) return

	const elapsed = total - timeLeft;
	setLine(-1, total - timeLeft)
	setLine(0, printSets(elapsed, params.repLength));

	if (timeLeft % params.timeSignature == 0) {
		tick(true);
	}
	else {
		tick(false);
	}
}

function metronomeTick(timeLeft, total) {
	if (!skipping()) tick(false);
}

const params = {
	get repLengthOptions() { return this.timeSignature === 5 ? ['5', '10', '15', '20', '30'] : ['8', '12', '16', '20', '32']; },
	get repLength() { return Number(this.repLengthOptions[settings.repLength]); },
	pauseLengthOptions: ['60', '90', '120'],
	get pauseLength() { return this.pauseLengthOptions[settings.pauseLength]; },
	prepareTimeOptions: ['3', '5', '7'],
	get prepareTime() { return this.prepareTimeOptions[settings.prepareTime]; },
	get timeSignature() { return settings.timeSignature === 1 ? 5 : 4; },
	get repsPerCycle() { return settings.pauseEveryLegs === 0 ? 10000000 : settings.pauseEveryLegs; },
	get addPauseText() { return `Add a pause of ${this.timeSignature} sec between`; }
}

return {
	settings: () => [
		{ key: 'repLength', label: 'Rep length', options: params.repLengthOptions, default: 2 },
		{ key: 'pauseEveryLegs', label: params.addPauseText, options: ['none', 'each', 'each 2'], default: 1 },
		{ key: 'timeSignature', label: 'Time signature', options: ['4', '5'], default: 1 },
		{ key: 'pauseLength', label: 'Preferred break time', options: params.pauseLengthOptions, default: 0 },
		{ key: 'prepareTime', label: 'Preparation time', options: params.prepareTimeOptions, default: 0 },
	],

	exos: [
		['Ticks & 1-minute breaks', function* () {
			while (true) {
				yield* sayAndHold('prepare', params.prepareTime, 'sky-400', `Prepare` /*, metronomeTick*/);
				step();
				yield* hold(1000, 'amber-400', 'Work', metronomeTick10);
				step();
				yield* sayAndHold('break', params.pauseLength, 'purple-600', 'Break', announceLast(5));
				step();
			}
		}],
		['30 sec plank', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* sayAndHold('prepare', 3, 'sky-400', `Prepare #${set}`, announceLast(2));
				step();

				yield* sayAndHold('work', 30, 'red-700', `Work #${set}`, announceLast(2));
				step();

				yield* sayAndHold('rest', 30, 'green-600', `Rest #${set}`);
				step();
			}
		}],
		['60 sec plank', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* sayAndHold('prepare', 3, 'sky-400', `Prepare #${set}`, announceLast(2));
				step();

				yield* sayAndHold('work', 60, 'red-700', `Work #${set}`, announceLast(2));
				step();

				yield* sayAndHold('rest', 60, 'green-600', `Rest #${set}`);
				step();
			}
		}],
		['1 min 30 break', function* () {
			yield* sayAndHold('break', 90, 'purple-600', 'Break', announceLast(5));
		}],
	]
};
