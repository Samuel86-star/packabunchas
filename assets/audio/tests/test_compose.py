"""Signal-level checks; these do not replace an in-game listening review."""
import importlib.util
from pathlib import Path
import unittest
import numpy as np

spec = importlib.util.spec_from_file_location('score', Path(__file__).parents[1]/'compose.py')
score = importlib.util.module_from_spec(spec)
spec.loader.exec_module(score)


class ScoreTests(unittest.TestCase):
    def test_velocity_gives_strong_notes_more_body_and_upper_partials(self):
        strong = score.note_velocity(0, 62)
        weak = score.note_velocity(.5, 62)
        self.assertGreater(strong, weak)
        ratios = []
        for velocity in [strong, weak]:
            signal = score.voice(62, 2, velocity=velocity)
            spectrum = np.abs(np.fft.rfft(signal))**2
            hz = np.fft.rfftfreq(len(signal), 1/score.RATE)
            ratios.append(spectrum[hz > 500].sum()/spectrum[hz < 400].sum())
        self.assertGreater(ratios[0], ratios[1])
        self.assertGreater(np.linalg.norm(score.voice(62, 2, velocity=strong)),
                           np.linalg.norm(score.voice(62, 2, velocity=weak)))
        self.assertEqual(strong, score.note_velocity(0, 62))

    def test_eq_clears_low_mids_without_removing_bass_or_shimmer(self):
        db = 20*np.log10(score.midrange_eq(np.array([150, 300, 490, 800, 1800])))
        self.assertGreater(db[0], -.2)
        self.assertGreater(db[4], -.2)
        self.assertTrue(np.all(db[1:4] < -2.8))
        self.assertAlmostEqual(db[2], -4)

    def test_accents_land_between_beats_and_stay_sparse(self):
        beats = np.array(score.pulse_beats())
        self.assertEqual(len(beats), score.BARS*2)
        self.assertTrue(np.all((beats % 1 > .45) & (beats % 1 < .60)))
        self.assertTrue(np.all(np.diff(beats) > 1.8))
        self.assertLess(beats[-1], score.BARS*4)

    def test_pulse_is_short_repeatable_and_soft_at_its_boundaries(self):
        pulse = score.micro_pulse(3)
        np.testing.assert_array_equal(pulse, score.micro_pulse(3))
        self.assertLess(len(pulse)/score.RATE, .2)
        self.assertLess(abs(pulse[0]), .0001)
        self.assertLess(abs(pulse[-1]), .0001)
        power = np.abs(np.fft.rfft(pulse))**2
        hz = np.fft.rfftfreq(len(pulse), 1/score.RATE)
        self.assertGreater(power[(hz > 850) & (hz < 3200)].sum()/power.sum(), .90)

    def test_bright_score_and_three_second_major_reward(self):
        self.assertEqual(score.BPM, 102)
        for quiet in (False, True):
            signal = score.compose(quiet)
            power = np.abs(np.fft.rfft(signal))**2
            hz = np.fft.rfftfreq(len(signal), 1/score.RATE)
            self.assertGreater(power[hz > 1000].sum()/power.sum(), .20)
        reward = score.victory()
        self.assertEqual(len(reward), 3*score.RATE)
        self.assertTrue(np.isfinite(reward).all())
        self.assertLessEqual(np.max(np.abs(reward)), .651)
        self.assertLess(abs(reward[-1]), .0001)
        np.testing.assert_array_equal(reward, score.victory())

    def test_scene_arrangements_differ_in_rhythm_and_melody_not_only_gain(self):
        home, puzzle = score.score_notes(False), score.score_notes(True)
        self.assertLess(len(puzzle), len(home)*.6)
        melodies = [[(beat, note) for note, beat, _, _, marimba in notes if not marimba]
                    for notes in (home, puzzle)]
        home_notes = [note for _, note in sorted(melodies[0])]
        puzzle_notes = [note for _, note in sorted(melodies[1])]
        self.assertLess(np.mean(np.abs(np.diff(puzzle_notes))),
                        np.mean(np.abs(np.diff(home_notes))))
        self.assertGreater(max(home_notes), max(puzzle_notes))
        # A gain-only alternate would correlate almost perfectly with the home mix.
        self.assertLess(abs(np.corrcoef(score.compose(False), score.compose(True))[0, 1]), .6)
        for notes in (home, puzzle):
            self.assertTrue(all(0 <= beat < score.BARS*4 for _, beat, _, _, _ in notes))

    def test_both_loops_keep_headroom_and_no_large_boundary_jump(self):
        for quiet in [False, True]:
            signal = score.compose(quiet)
            self.assertEqual(len(signal), score.N)
            self.assertTrue(np.isfinite(signal).all())
            self.assertLess(np.max(np.abs(signal)), .5)
            nearby = max(np.abs(np.diff(signal[:1600])).max(), np.abs(np.diff(signal[-1600:])).max())
            self.assertLessEqual(abs(signal[0]-signal[-1]), nearby)


if __name__ == '__main__':
    unittest.main()
