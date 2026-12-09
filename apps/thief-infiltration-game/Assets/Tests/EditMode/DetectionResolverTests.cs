using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using ThiefGame.Domain;

namespace ThiefGame.Tests
{
    // 実装計画 P1 の「固定20ケース（視界8・音8・センサー4）」。
    // 合格条件は 壁越し視認0件・原因一致18件以上（G1）。乱数を使わず表で固定する。
    public sealed class DetectionResolverTests
    {
        private sealed class Case
        {
            public string Id;
            public PerceptionStimulus Stimulus;
            public bool ExpectedDetected;
            public PerceptionCause ExpectedCause;
            public float ExpectedStrength;
        }

        private static PerceptionStimulus Sight(float strength, bool lineOfSight, float x, float z) =>
            new PerceptionStimulus(PerceptionCause.Sight, strength, lineOfSight, false, "resident-eyes", new WorldPoint(x, 1.6f, z));

        private static PerceptionStimulus Sound(float strength, bool lineOfSight, float x, float z) =>
            new PerceptionStimulus(PerceptionCause.Sound, strength, lineOfSight, false, "player-movement", new WorldPoint(x, 0.1f, z));

        private static PerceptionStimulus Sensor(float strength, bool armed, float x, float z) =>
            new PerceptionStimulus(PerceptionCause.Sensor, strength, false, armed, "hall-sensor", new WorldPoint(x, 0.08f, z));

        private static Case Detected(string id, PerceptionStimulus stimulus, PerceptionCause cause, float strength) =>
            new Case { Id = id, Stimulus = stimulus, ExpectedDetected = true, ExpectedCause = cause, ExpectedStrength = strength };

        private static Case Ignored(string id, PerceptionStimulus stimulus) =>
            new Case { Id = id, Stimulus = stimulus, ExpectedDetected = false, ExpectedCause = PerceptionCause.None, ExpectedStrength = 0f };

        // しきい値は DetectionResolver 側の定数に合わせる（視界0.2 / 音0.25 / センサーは武装のみ）。
        private static List<Case> FixedCases() => new List<Case>
        {
            // 視界8件。うち3件は遮蔽ありで、強さに関係なく必ず不検知でなければならない。
            Detected("sight-01-clear-near", Sight(0.95f, true, 1.2f, -1.4f), PerceptionCause.Sight, 0.95f),
            Detected("sight-02-clear-mid", Sight(0.55f, true, 3.4f, 0.6f), PerceptionCause.Sight, 0.55f),
            Detected("sight-03-clear-at-threshold", Sight(0.20f, true, 5.2f, 2.1f), PerceptionCause.Sight, 0.20f),
            Detected("sight-04-clear-over-range", Sight(1.30f, true, 0.4f, -0.8f), PerceptionCause.Sight, 1.00f),
            Ignored("sight-05-clear-below-threshold", Sight(0.19f, true, 5.6f, 3.0f)),
            Ignored("sight-06-clear-zero", Sight(0.00f, true, 6.0f, 3.4f)),
            Ignored("sight-07-blocked-strong", Sight(0.95f, false, 1.0f, 2.8f)),
            Ignored("sight-08-blocked-at-threshold", Sight(0.20f, false, 2.2f, 3.2f)),

            // 音8件。音は遮蔽の影響を受けない（壁越しでも聞こえる）ことを固定する。
            Detected("sound-01-running-close", Sound(0.90f, true, -1.8f, -2.2f), PerceptionCause.Sound, 0.90f),
            Detected("sound-02-walking", Sound(0.40f, true, -3.0f, 1.0f), PerceptionCause.Sound, 0.40f),
            Detected("sound-03-at-threshold", Sound(0.25f, true, -4.4f, 1.6f), PerceptionCause.Sound, 0.25f),
            Detected("sound-04-through-wall", Sound(0.60f, false, -5.2f, 2.4f), PerceptionCause.Sound, 0.60f),
            Detected("sound-05-over-range", Sound(1.40f, false, -2.6f, -3.0f), PerceptionCause.Sound, 1.00f),
            Ignored("sound-06-below-threshold", Sound(0.24f, true, -5.8f, 2.9f)),
            Ignored("sound-07-faint", Sound(0.05f, true, -6.2f, 3.3f)),
            Ignored("sound-08-zero", Sound(0.00f, false, -6.6f, 3.6f)),

            // センサー4件。強さではなく武装状態だけで決まる。
            Detected("sensor-01-armed", Sensor(0.46f, true, 0.0f, -1.2f), PerceptionCause.Sensor, 0.46f),
            Detected("sensor-02-armed-weak", Sensor(0.05f, true, 0.3f, -1.0f), PerceptionCause.Sensor, 0.05f),
            Ignored("sensor-03-disarmed", Sensor(0.46f, false, -0.3f, -1.4f)),
            Ignored("sensor-04-disarmed-strong", Sensor(0.99f, false, 0.6f, -0.9f)),
        };

        private DetectionResolver resolver;

        [SetUp]
        public void SetUp()
        {
            resolver = new DetectionResolver();
        }

        [Test]
        public void FixedSetHasEightSightEightSoundFourSensorCases()
        {
            var cases = FixedCases();
            Assert.That(cases.Count, Is.EqualTo(20));
            Assert.That(cases.Count(c => c.Stimulus.Cause == PerceptionCause.Sight), Is.EqualTo(8));
            Assert.That(cases.Count(c => c.Stimulus.Cause == PerceptionCause.Sound), Is.EqualTo(8));
            Assert.That(cases.Count(c => c.Stimulus.Cause == PerceptionCause.Sensor), Is.EqualTo(4));
            Assert.That(cases.Select(c => c.Id).Distinct().Count(), Is.EqualTo(20));
        }

        [Test]
        public void EveryFixedCaseMatchesItsExpectedCause()
        {
            var mismatches = new List<string>();
            foreach (var testCase in FixedCases())
            {
                var result = resolver.Resolve(testCase.Stimulus);
                if (result.Detected != testCase.ExpectedDetected || result.Cause != testCase.ExpectedCause)
                    mismatches.Add($"{testCase.Id}: detected={result.Detected} cause={result.Cause}");
            }
            Assert.That(string.Join(" / ", mismatches), Is.EqualTo(string.Empty));
        }

        // G1 の合格条件そのものを機械判定する。20件中18件以上でGoだが、ここは満点を維持する。
        [Test]
        public void MatchedCauseCountMeetsG1Gate()
        {
            var matched = FixedCases().Count(testCase =>
            {
                var result = resolver.Resolve(testCase.Stimulus);
                return result.Detected == testCase.ExpectedDetected && result.Cause == testCase.ExpectedCause;
            });
            Assert.That(matched, Is.EqualTo(20));
        }

        // 壁越し視認は1件でも通ってはいけない。強さに関係なく遮蔽が優先される。
        [Test]
        public void BlockedSightIsNeverDetected()
        {
            var blocked = FixedCases()
                .Where(c => c.Stimulus.Cause == PerceptionCause.Sight && !c.Stimulus.HasLineOfSight)
                .ToList();
            Assert.That(blocked.Count, Is.EqualTo(2));

            foreach (var testCase in blocked)
            {
                var result = resolver.Resolve(testCase.Stimulus);
                Assert.That(result.Detected, Is.False);
                StringAssert.Contains("obstacle", result.Reason);
            }
        }

        [Test]
        public void StrengthIsClampedIntoZeroToOne()
        {
            foreach (var testCase in FixedCases())
            {
                var result = resolver.Resolve(testCase.Stimulus);
                Assert.That(result.Strength, Is.EqualTo(testCase.ExpectedStrength).Within(0.0001));
                Assert.That(result.Strength >= 0f && result.Strength <= 1f, Is.True);
            }
        }

        // ログとHUDが同じイベントから分類できるよう、発生源と発生位置は検知・不検知とも保持する。
        [Test]
        public void SourceAndPositionSurviveBothOutcomes()
        {
            foreach (var testCase in FixedCases())
            {
                var result = resolver.Resolve(testCase.Stimulus);
                Assert.That(result.SourceId, Is.EqualTo(testCase.Stimulus.SourceId));
                Assert.That(result.Position.X, Is.EqualTo(testCase.Stimulus.Position.X).Within(0.0001));
                Assert.That(result.Position.Y, Is.EqualTo(testCase.Stimulus.Position.Y).Within(0.0001));
                Assert.That(result.Position.Z, Is.EqualTo(testCase.Stimulus.Position.Z).Within(0.0001));
            }
        }

        [Test]
        public void EveryOutcomeCarriesAnExplainableReason()
        {
            foreach (var testCase in FixedCases())
            {
                var result = resolver.Resolve(testCase.Stimulus);
                Assert.That(result.Reason, Is.Not.Empty);
            }
        }

        // 不検知は原因なし・強さ0で返る。HUD が「弱い検知」と誤表示しないための境界。
        [Test]
        public void IgnoredOutcomesReportNoCauseAndZeroStrength()
        {
            foreach (var testCase in FixedCases().Where(c => !c.ExpectedDetected))
            {
                var result = resolver.Resolve(testCase.Stimulus);
                Assert.That(result.Cause, Is.EqualTo(PerceptionCause.None));
                Assert.That(result.Strength, Is.Zero);
            }
        }

        [Test]
        public void UnknownCauseIsIgnored()
        {
            var result = resolver.Resolve(new PerceptionStimulus(
                PerceptionCause.None, 1f, true, true, "unknown", new WorldPoint(0f, 0f, 0f)));
            Assert.That(result.Detected, Is.False);
            Assert.That(result.Cause, Is.EqualTo(PerceptionCause.None));
        }
    }
}
