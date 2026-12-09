using System;
using System.Collections.Generic;

namespace ThiefGame.Domain
{
    public enum ObservationKind
    {
        Schedule,
        Entrance,
        Sensor,
        Loot,
        Escape
    }

    [Serializable]
    public sealed class Observation
    {
        public string Id;
        public ObservationKind Kind;
        public string TimeLabel;
        public string PlaceLabel;
        public string Fact;
        public float Confidence;
    }

    public sealed class ObservationRecorder
    {
        private readonly List<Observation> _items = new List<Observation>();
        public IReadOnlyList<Observation> Items => _items;

        public bool Record(Observation observation)
        {
            if (observation == null || string.IsNullOrWhiteSpace(observation.Id)) return false;
            for (var i = 0; i < _items.Count; i++)
            {
                if (_items[i].Id != observation.Id) continue;
                if (observation.Confidence > _items[i].Confidence) _items[i] = observation;
                return false;
            }
            _items.Add(observation);
            return true;
        }

        public bool Has(string id)
        {
            for (var i = 0; i < _items.Count; i++)
                if (_items[i].Id == id) return true;
            return false;
        }
    }
}
