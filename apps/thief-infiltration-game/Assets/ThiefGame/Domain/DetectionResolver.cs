namespace ThiefGame.Domain
{
    public sealed class DetectionResolver
    {
        public const float MinimumSightStrength = 0.2f;
        public const float MinimumSoundStrength = 0.25f;

        public DetectionResult Resolve(PerceptionStimulus stimulus)
        {
            switch (stimulus.Cause)
            {
                case PerceptionCause.Sight:
                    if (!stimulus.HasLineOfSight)
                        return DetectionResult.Ignored(stimulus, "Sight blocked by an obstacle");
                    if (stimulus.Strength < MinimumSightStrength)
                        return DetectionResult.Ignored(stimulus, "Sight signal below threshold");
                    return Accepted(stimulus, "Clear sight of the player");

                case PerceptionCause.Sound:
                    if (stimulus.Strength < MinimumSoundStrength)
                        return DetectionResult.Ignored(stimulus, "Sound below hearing threshold");
                    return Accepted(stimulus, "Player-made sound reached the resident");

                case PerceptionCause.Sensor:
                    if (!stimulus.SensorArmed)
                        return DetectionResult.Ignored(stimulus, "Sensor is not armed");
                    return Accepted(stimulus, "Armed fictional sensor was crossed");

                default:
                    return DetectionResult.Ignored(stimulus, "No perception cause");
            }
        }

        private static DetectionResult Accepted(PerceptionStimulus stimulus, string reason)
        {
            return new DetectionResult(true, stimulus.Cause, Clamp01(stimulus.Strength), stimulus.SourceId, stimulus.Position, reason);
        }

        private static float Clamp01(float value)
        {
            if (value < 0f) return 0f;
            return value > 1f ? 1f : value;
        }
    }
}
