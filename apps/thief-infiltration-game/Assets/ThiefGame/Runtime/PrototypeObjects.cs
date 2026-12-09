using ThiefGame.Domain;
using UnityEngine;

namespace ThiefGame.Runtime
{
    public interface IPrototypeInteractable
    {
        void Interact(GameDirector director);
    }

    public sealed class ObservationTarget : MonoBehaviour
    {
        public string Id { get; private set; }
        public string Kind { get; private set; }
        public string Place { get; private set; }
        public string Fact { get; private set; }

        public void Configure(string id, string kind, string place, string fact)
        {
            Id = id;
            Kind = kind;
            Place = place;
            Fact = fact;
        }
    }

    public sealed class EntryDoor : MonoBehaviour
    {
        public string Id { get; private set; }
        public string Label { get; private set; }

        public void Configure(string id, string label)
        {
            Id = id;
            Label = label;
        }

        public void Open()
        {
            gameObject.SetActive(false);
        }
    }

    public sealed class LootPickup : MonoBehaviour, IPrototypeInteractable
    {
        private LootItem _item;

        public void Configure(string id, string label, int value, float weight, int slots)
        {
            _item = new LootItem { Id = id, Label = label, Value = value, Weight = weight, Slots = slots };
        }

        public void Interact(GameDirector director)
        {
            if (_item == null || !director.TryTakeLoot(_item)) return;
            gameObject.SetActive(false);
        }
    }
}
