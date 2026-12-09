using System;
using System.Collections.Generic;

namespace ThiefGame.Domain
{
    public sealed class ResidentMind
    {
        private readonly List<DetectionResult> _history = new List<DetectionResult>();

        public ResidentState State { get; private set; } = ResidentState.Normal;
        public float Suspicion { get; private set; }
        public WorldPoint LastKnownPosition { get; private set; }
        public IReadOnlyList<DetectionResult> History => _history;

        public ResidentState Apply(DetectionResult result)
        {
            if (!result.Detected) return State;

            _history.Add(result);
            LastKnownPosition = result.Position;
            var multiplier = result.Cause == PerceptionCause.Sensor ? 1.2f : 1f;
            Suspicion = Math.Min(1f, Suspicion + result.Strength * multiplier);
            State = StateFor(Suspicion);
            return State;
        }

        public ResidentState Tick(float secondsWithoutEvidence)
        {
            if (secondsWithoutEvidence <= 0f || State == ResidentState.Reporting) return State;
            Suspicion = Math.Max(0f, Suspicion - secondsWithoutEvidence * 0.08f);
            State = StateFor(Suspicion);
            return State;
        }

        public void Reset()
        {
            State = ResidentState.Normal;
            Suspicion = 0f;
            _history.Clear();
        }

        private static ResidentState StateFor(float suspicion)
        {
            if (suspicion >= 0.9f) return ResidentState.Reporting;
            if (suspicion >= 0.7f) return ResidentState.Alert;
            if (suspicion >= 0.45f) return ResidentState.Investigating;
            if (suspicion >= 0.15f) return ResidentState.Suspicious;
            return ResidentState.Normal;
        }
    }
}
