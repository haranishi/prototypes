using System;

namespace ThiefGame.Domain
{
    public enum ResidentState
    {
        Normal,
        Suspicious,
        Investigating,
        Alert,
        Reporting
    }

    public enum PerceptionCause
    {
        None,
        Sight,
        Sound,
        Sensor
    }

    [Serializable]
    public readonly struct WorldPoint
    {
        public readonly float X;
        public readonly float Y;
        public readonly float Z;

        public WorldPoint(float x, float y, float z)
        {
            X = x;
            Y = y;
            Z = z;
        }
    }

    public readonly struct PerceptionStimulus
    {
        public readonly PerceptionCause Cause;
        public readonly float Strength;
        public readonly bool HasLineOfSight;
        public readonly bool SensorArmed;
        public readonly string SourceId;
        public readonly WorldPoint Position;

        public PerceptionStimulus(
            PerceptionCause cause,
            float strength,
            bool hasLineOfSight,
            bool sensorArmed,
            string sourceId,
            WorldPoint position)
        {
            Cause = cause;
            Strength = strength;
            HasLineOfSight = hasLineOfSight;
            SensorArmed = sensorArmed;
            SourceId = sourceId ?? string.Empty;
            Position = position;
        }
    }

    public readonly struct DetectionResult
    {
        public readonly bool Detected;
        public readonly PerceptionCause Cause;
        public readonly float Strength;
        public readonly string SourceId;
        public readonly WorldPoint Position;
        public readonly string Reason;

        public DetectionResult(bool detected, PerceptionCause cause, float strength, string sourceId, WorldPoint position, string reason)
        {
            Detected = detected;
            Cause = cause;
            Strength = strength;
            SourceId = sourceId;
            Position = position;
            Reason = reason;
        }

        public static DetectionResult Ignored(PerceptionStimulus stimulus, string reason)
        {
            return new DetectionResult(false, PerceptionCause.None, 0f, stimulus.SourceId, stimulus.Position, reason);
        }
    }
}
