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

function* oneLeg(totalRounds, workTime, restTime) {
	for (let currentRound = 1; currentRound <= totalRounds; currentRound += 1) {
		yield* sayAndHold('work', workTime, 'red-700', `Work ${currentRound}/${totalRounds}`, announceLast(2));

		if (currentRound < totalRounds) {
			if ([6, 8, 10, 12, 14, 16, 18, 20].includes(currentRound)) {
				say(`${currentRound} rep`);
			}
			else {
				say('rest');
			}
			yield* hold(restTime, 'green-600', `Rest ${currentRound + 1}/${totalRounds}`);
		}
	}
}

function* routine(text, options) {
	const { skipBreak, reps, secondLeg } = {
		skipBreak: false, reps: 8, secondLeg: true, ...options
	}

	yield* sayAndHold('prepare', 7, 'sky-400', `Prepare ${text}`, announceLast(2));
	step()

	yield* oneLeg(reps, 7, 3);
	step()

	if (secondLeg) {
		yield* sayAndHold('second leg', 5, 'sky-400', 'Second leg', announceLast(2));
		step()

		yield* oneLeg(reps, 7, 3);
		step()
	}

	if (!skipBreak) {
		yield* sayAndHold('break', 90, 'purple-600', `Break ${text}`, announceLast(3));
		step()
	}
}

function printSets(elapsed, repTime) {
	let series = 0;

	if (params.repsPerCycle) {
		// Add a 5 second pause between reps
		const cycle = params.repsPerCycle * repTime + params.timeSignature;
		const completedCycles = Math.floor(elapsed / cycle);
		const repsInCycle = Math.min((elapsed % cycle) / repTime, params.repsPerCycle);
		series = completedCycles * params.repsPerCycle + repsInCycle;
	}
	else {
		series = elapsed / repTime;
	}

	return `${repTime} sec sets: ~${series.toFixed(1)}`
}

function metronomeTick10(timeLeft, total) {
	if (skipping()) return

	const elapsed = total - timeLeft;
	setLine(-1, total - timeLeft)
	setLine(0, printSets(elapsed, params.repLength));

	if (timeLeft % params.timeSignature == params.timeSignature - 1) {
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
	get timeSignature() { return settings.timeSignature === 1 ? 5 : 4; },
	get repLengthOptions() { return this.timeSignature === 5 ? ['10', '15', '20', '30', '60'] : ['12', '16', '20', '32', '60']; },
	get repLength() { return Number(this.repLengthOptions[settings.repLength]); },
	pauseLengthOptions: ['60', '90', '120'],
	get pauseLength() { return this.pauseLengthOptions[settings.pauseLength]; },
	get repsPerCycle() { return settings.pauseEveryLegs; }
}

return {
	settings: () => [
		{ key: 'repLength', label: 'Rep length', options: params.repLengthOptions, default: 1 },
		{ key: 'pauseEveryLegs', label: 'Add a pause (time signature)', options: ['none', 'each', 'each 2'], default: 1 },
		{ key: 'timeSignature', label: 'Time signature', options: ['4', '5'], default: 1 },
		{ key: 'pauseLength', label: 'Preferred break time', options: params.pauseLengthOptions, default: 0 },
	],

	exos: [
		['Ticks & 1-minute breaks', function* () {
			while (true) {
				yield* sayAndHold('prepare', 3, 'sky-400', `Prepare` /*, metronomeTick*/);
				step();
				yield* hold(999, 'amber-400', 'Work', metronomeTick10);
				step();
				yield* sayAndHold('break', params.pauseLength, 'purple-600', 'Break', announceLast(5));
				step();
			}
		}],
	/*	['∞ sets, 2 legs, 8 reps, 7+3 secs', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* routine(`#${set}`);
			}
		}],
		['∞ sets, 2 legs, 10 reps, 7+3 secs', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* routine(`#${set}`, { reps: 10 });
			}
		}],
		['∞ sets, 2x8 reps, 7+3 secs', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* routine(`#${set}`, { reps: 16, secondLeg: false });
			}
		}],
		['∞ sets, 2x10 reps, 7+3 secs', function* () {
			for (let set = 1; set <= 100; set++) {
				yield* routine(`#${set}`, { reps: 20, secondLeg: false });
			}
		}],
		['2 sets, 2 legs, 8 reps, 7+3 secs', function* () {
			for (let set = 1; set <= 2; set++) {
				yield* routine(`${set}/2`, { skipBreak: set === 2 });
			}
		}],*/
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
