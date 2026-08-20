using NUnit.Framework;
using ThiefGame.Domain;

namespace ThiefGame.Tests
{
    // 実装計画 P1 の「5状態AI」。しきい値と減衰を固定し、状態遷移が説明可能であることを守る。
    public sealed class ResidentMindTests
    {
        private ResidentMind mind;

        [SetUp]
        public void SetUp()
        {
            mind = new ResidentMind();
        }

        private static DetectionResult Evidence(PerceptionCause cause, float strength, float x = 0f, float z = 0f) =>
            new DetectionResult(true, cause, strength, "test-source", new WorldPoint(x, 1f, z), "test evidence");

        private static PerceptionStimulus Stimulus(float x, float z) =>
            new PerceptionStimulus(PerceptionCause.Sound, 0.1f, false, false, "test-source", new WorldPoint(x, 1f, z));

        [Test]
        public void StartsNormalWithoutSuspicion()
        {
            Assert.That(mind.State, Is.EqualTo(ResidentState.Normal));
            Assert.That(mind.Suspicion, Is.Zero);
            Assert.That(mind.History.Count, Is.Zero);
        }

        [Test]
        public void UndetectedResultChangesNothing()
        {
            mind.Apply(DetectionResult.Ignored(Stimulus(4f, 4f), "below threshold"));

            Assert.That(mind.State, Is.EqualTo(ResidentState.Normal));
            Assert.That(mind.Suspicion, Is.Zero);
            Assert.That(mind.History.Count, Is.Zero);
        }

        [TestCase(0.14f, ResidentState.Normal)]
        [TestCase(0.15f, ResidentState.Suspicious)]
        [TestCase(0.44f, ResidentState.Suspicious)]
        [TestCase(0.45f, ResidentState.Investigating)]
        [TestCase(0.69f, ResidentState.Investigating)]
        [TestCase(0.70f, ResidentState.Alert)]
        [TestCase(0.89f, ResidentState.Alert)]
        [TestCase(0.90f, ResidentState.Reporting)]
        public void SuspicionThresholdsMapToFiveStates(float strength, ResidentState expected)
        {
            var state = mind.Apply(Evidence(PerceptionCause.Sound, strength));

            Assert.That(state, Is.EqualTo(expected));
            Assert.That(mind.State, Is.EqualTo(expected));
        }

        // センサーは目撃・音より重い証拠として扱う（1.2倍）。
        [Test]
        public void SensorEvidenceWeighsMoreThanSightOrSound()
        {
            mind.Apply(Evidence(PerceptionCause.Sensor, 0.5f));
            Assert.That(mind.Suspicion, Is.EqualTo(0.6).Within(0.0001));
            Assert.That(mind.State, Is.EqualTo(ResidentState.Investigating));

            var comparison = new ResidentMind();
            comparison.Apply(Evidence(PerceptionCause.Sound, 0.5f));
            Assert.That(comparison.Suspicion, Is.EqualTo(0.5).Within(0.0001));
        }

        [Test]
        public void SuspicionIsCappedAtOne()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.8f));
            mind.Apply(Evidence(PerceptionCause.Sound, 0.8f));

            Assert.That(mind.Suspicion, Is.EqualTo(1).Within(0.0001));
            Assert.That(mind.State, Is.EqualTo(ResidentState.Reporting));
        }

        [Test]
        public void LastKnownPositionFollowsNewestEvidence()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.3f, 1f, 2f));
            mind.Apply(Evidence(PerceptionCause.Sight, 0.3f, -5f, 7f));

            Assert.That(mind.LastKnownPosition.X, Is.EqualTo(-5).Within(0.0001));
            Assert.That(mind.LastKnownPosition.Z, Is.EqualTo(7).Within(0.0001));
            Assert.That(mind.History.Count, Is.EqualTo(2));
        }

        [Test]
        public void SuspicionDecaysEightPercentPerSecondWithoutEvidence()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.5f));
            var state = mind.Tick(1f);

            Assert.That(mind.Suspicion, Is.EqualTo(0.42).Within(0.0001));
            Assert.That(state, Is.EqualTo(ResidentState.Suspicious));
        }

        [Test]
        public void DecayStopsAtZeroAndReturnsToNormal()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.16f));
            mind.Tick(10f);

            Assert.That(mind.Suspicion, Is.Zero);
            Assert.That(mind.State, Is.EqualTo(ResidentState.Normal));
        }

        // 通報に入ったら時間経過では戻らない。逃走の締切を成立させるための固着。
        [Test]
        public void ReportingDoesNotDecay()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.95f));
            Assert.That(mind.State, Is.EqualTo(ResidentState.Reporting));

            mind.Tick(30f);

            Assert.That(mind.State, Is.EqualTo(ResidentState.Reporting));
            Assert.That(mind.Suspicion, Is.EqualTo(0.95).Within(0.0001));
        }

        [Test]
        public void NonPositiveTickChangesNothing()
        {
            mind.Apply(Evidence(PerceptionCause.Sound, 0.5f));
            mind.Tick(0f);
            mind.Tick(-3f);

            Assert.That(mind.Suspicion, Is.EqualTo(0.5).Within(0.0001));
        }

        [Test]
        public void ResetClearsStateSuspicionAndHistory()
        {
            mind.Apply(Evidence(PerceptionCause.Sensor, 0.9f));
            mind.Reset();

            Assert.That(mind.State, Is.EqualTo(ResidentState.Normal));
            Assert.That(mind.Suspicion, Is.Zero);
            Assert.That(mind.History.Count, Is.Zero);
        }
    }
}
