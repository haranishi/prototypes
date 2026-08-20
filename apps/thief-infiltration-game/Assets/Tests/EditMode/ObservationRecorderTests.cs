using NUnit.Framework;
using ThiefGame.Domain;

namespace ThiefGame.Tests
{
    // 実装計画 P2 の下見ノート。同じ観察を何度見ても増殖せず、確度が上がったときだけ中身が更新される。
    public sealed class ObservationRecorderTests
    {
        private ObservationRecorder recorder;

        [SetUp]
        public void SetUp()
        {
            recorder = new ObservationRecorder();
        }

        private static Observation Note(string id, float confidence, string fact) => new Observation
        {
            Id = id,
            Kind = ObservationKind.Schedule,
            TimeLabel = "22:00",
            PlaceLabel = "Window",
            Fact = fact,
            Confidence = confidence,
        };

        [Test]
        public void RecordsANewObservation()
        {
            Assert.That(recorder.Record(Note("resident-route", 0.4f, "east room loop")), Is.True);
            Assert.That(recorder.Has("resident-route"), Is.True);
            Assert.That(recorder.Items.Count, Is.EqualTo(1));
        }

        [Test]
        public void RejectsNullOrBlankId()
        {
            Assert.That(recorder.Record(null), Is.False);
            Assert.That(recorder.Record(Note(string.Empty, 0.9f, "no id")), Is.False);
            Assert.That(recorder.Record(Note("   ", 0.9f, "blank id")), Is.False);
            Assert.That(recorder.Items.Count, Is.Zero);
        }

        // 同IDは追加しない（false）が、確度が上がっていれば中身を差し替える。
        [Test]
        public void HigherConfidenceReplacesTheEntryWithoutAddingOne()
        {
            recorder.Record(Note("front-entry", 0.3f, "guess"));
            Assert.That(recorder.Record(Note("front-entry", 0.8f, "confirmed")), Is.False);

            Assert.That(recorder.Items.Count, Is.EqualTo(1));
            Assert.That(recorder.Items[0].Fact, Is.EqualTo("confirmed"));
            Assert.That(recorder.Items[0].Confidence, Is.EqualTo(0.8).Within(0.0001));
        }

        [Test]
        public void LowerOrEqualConfidenceKeepsTheExistingEntry()
        {
            recorder.Record(Note("side-entry", 0.7f, "observed twice"));
            recorder.Record(Note("side-entry", 0.7f, "same confidence"));
            recorder.Record(Note("side-entry", 0.2f, "weaker guess"));

            Assert.That(recorder.Items.Count, Is.EqualTo(1));
            Assert.That(recorder.Items[0].Fact, Is.EqualTo("observed twice"));
        }

        [Test]
        public void DifferentIdsAccumulateInOrder()
        {
            recorder.Record(Note("sensor-zone", 0.5f, "red marker in the hall"));
            recorder.Record(Note("alley-escape", 0.5f, "green marker in the alley"));

            Assert.That(recorder.Items.Count, Is.EqualTo(2));
            Assert.That(recorder.Items[0].Id, Is.EqualTo("sensor-zone"));
            Assert.That(recorder.Items[1].Id, Is.EqualTo("alley-escape"));
        }

        [Test]
        public void HasIsFalseForUnrecordedId()
        {
            recorder.Record(Note("sensor-zone", 0.5f, "red marker in the hall"));

            Assert.That(recorder.Has("unknown-id"), Is.False);
        }
    }
}
