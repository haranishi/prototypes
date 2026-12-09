using System;
using System.Collections.Generic;

namespace ThiefGame.Domain
{
    public enum HeistPhase
    {
        Scout,
        Plan,
        LockPuzzle,
        Infiltration,
        Escape,
        Result
    }

    [Serializable]
    public sealed class HeistPlan
    {
        public string EntryId = "front";
        public string EscapeId = "alley";
        public string PriorityLootId = "amber-box";
    }

    [Serializable]
    public sealed class LootItem
    {
        public string Id;
        public string Label;
        public int Value;
        public float Weight;
        public int Slots;
    }

    public sealed class LootBag
    {
        private readonly List<LootItem> _items = new List<LootItem>();
        public int CapacitySlots { get; }
        public IReadOnlyList<LootItem> Items => _items;
        public int UsedSlots { get; private set; }
        public float Weight { get; private set; }
        public int Value { get; private set; }

        public LootBag(int capacitySlots)
        {
            CapacitySlots = capacitySlots;
        }

        public bool TryAdd(LootItem item)
        {
            if (item == null || item.Slots <= 0 || UsedSlots + item.Slots > CapacitySlots) return false;
            _items.Add(item);
            UsedSlots += item.Slots;
            Weight += item.Weight;
            Value += item.Value;
            return true;
        }

        public LootItem DropLast()
        {
            if (_items.Count == 0) return null;
            var index = _items.Count - 1;
            var item = _items[index];
            _items.RemoveAt(index);
            UsedSlots -= item.Slots;
            Weight -= item.Weight;
            Value -= item.Value;
            return item;
        }
    }

    public sealed class AbstractLockPuzzle
    {
        public int RequiredHits { get; }
        public int Hits { get; private set; }
        public int Misses { get; private set; }
        public bool IsComplete => Hits >= RequiredHits;

        public AbstractLockPuzzle(int requiredHits = 3)
        {
            RequiredHits = requiredHits < 1 ? 1 : requiredHits;
        }

        public bool TryPulse(float normalizedCursor)
        {
            var success = normalizedCursor >= 0.42f && normalizedCursor <= 0.58f;
            if (success) Hits++;
            else Misses++;
            return success;
        }
    }
}
