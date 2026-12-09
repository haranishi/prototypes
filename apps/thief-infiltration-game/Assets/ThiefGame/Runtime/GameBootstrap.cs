using System.Collections.Generic;
using UnityEngine;

namespace ThiefGame.Runtime
{
    public sealed class GameBootstrap : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void EnsureBootstrap()
        {
            if (FindFirstObjectByType<GameBootstrap>() == null)
                new GameObject("GameBootstrap").AddComponent<GameBootstrap>();
        }

        private void Awake()
        {
            if (FindFirstObjectByType<GameDirector>() != null) return;
            Application.targetFrameRate = 60;
            BuildPrototype();
        }

        private static void BuildPrototype()
        {
            var directorObject = new GameObject("GameDirector");
            var director = directorObject.AddComponent<GameDirector>();

            var player = CreatePlayer();
            var resident = CreateResident();
            BuildHouse(director);
            BuildObservationMarkers(director, resident.transform);

            director.Initialize(player, resident);
        }

        private static FirstPersonController CreatePlayer()
        {
            var root = new GameObject("Player");
            root.transform.position = new Vector3(0f, 1.05f, -9f);
            var controller = root.AddComponent<CharacterController>();
            controller.height = 1.8f;
            controller.radius = 0.32f;
            controller.center = new Vector3(0f, 0.9f, 0f);

            var cameraObject = new GameObject("PlayerCamera");
            cameraObject.transform.SetParent(root.transform, false);
            cameraObject.transform.localPosition = new Vector3(0f, 1.55f, 0f);
            var camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 72f;
            cameraObject.AddComponent<AudioListener>();

            var movement = root.AddComponent<FirstPersonController>();
            movement.SetCamera(camera);
            return movement;
        }

        private static ResidentAgent CreateResident()
        {
            var resident = Primitive("Resident", PrimitiveType.Capsule, new Vector3(1.8f, 1f, 1.8f), new Vector3(0.75f, 1f, 0.75f), new Color(0.92f, 0.46f, 0.36f));
            var agent = resident.AddComponent<ResidentAgent>();
            agent.SetPatrol(new Vector3(-3.5f, 1f, 1.8f), new Vector3(3.5f, 1f, 1.8f));
            return agent;
        }

        private static void BuildHouse(GameDirector director)
        {
            Primitive("Ground", PrimitiveType.Cube, new Vector3(0f, -0.25f, 0f), new Vector3(28f, 0.5f, 28f), new Color(0.12f, 0.15f, 0.18f));
            Primitive("HouseFloor", PrimitiveType.Cube, new Vector3(0f, 0f, 0f), new Vector3(12f, 0.25f, 8f), new Color(0.32f, 0.34f, 0.35f));

            var wallColor = new Color(0.72f, 0.68f, 0.58f);
            Primitive("BackWall", PrimitiveType.Cube, new Vector3(0f, 1.5f, 4f), new Vector3(12f, 3f, 0.3f), wallColor);
            Primitive("RightWall", PrimitiveType.Cube, new Vector3(6f, 1.5f, 0f), new Vector3(0.3f, 3f, 8f), wallColor);
            Primitive("FrontWallLeft", PrimitiveType.Cube, new Vector3(-3.8f, 1.5f, -4f), new Vector3(4.4f, 3f, 0.3f), wallColor);
            Primitive("FrontWallRight", PrimitiveType.Cube, new Vector3(3.8f, 1.5f, -4f), new Vector3(4.4f, 3f, 0.3f), wallColor);
            Primitive("LeftWallFront", PrimitiveType.Cube, new Vector3(-6f, 1.5f, -2.4f), new Vector3(0.3f, 3f, 3.2f), wallColor);
            Primitive("LeftWallBack", PrimitiveType.Cube, new Vector3(-6f, 1.5f, 2.8f), new Vector3(0.3f, 3f, 2.4f), wallColor);

            var front = Primitive("FrontEntry", PrimitiveType.Cube, new Vector3(0f, 1.05f, -4f), new Vector3(2.8f, 2.1f, 0.35f), new Color(0.24f, 0.5f, 0.68f));
            var frontDoor = front.AddComponent<EntryDoor>();
            frontDoor.Configure("front", "Front geometric gate");
            director.RegisterEntry(frontDoor);

            var side = Primitive("SideEntry", PrimitiveType.Cube, new Vector3(-6f, 1.05f, 0.6f), new Vector3(0.35f, 2.1f, 2.0f), new Color(0.28f, 0.64f, 0.54f));
            var sideDoor = side.AddComponent<EntryDoor>();
            sideDoor.Configure("side", "Side geometric gate");
            director.RegisterEntry(sideDoor);

            Primitive("Table", PrimitiveType.Cube, new Vector3(2.5f, 0.55f, 0.5f), new Vector3(2.2f, 1.1f, 1.2f), new Color(0.34f, 0.24f, 0.18f));
            CreateLoot("amber-box", "Amber Box", new Vector3(2.2f, 1.3f, 0.5f), 450, 1f, 1, new Color(0.95f, 0.66f, 0.2f));
            CreateLoot("blue-vase", "Blue Vase", new Vector3(2.8f, 1.35f, 0.5f), 700, 3.2f, 2, new Color(0.22f, 0.58f, 0.82f));
            CreateLoot("stone-block", "Heavy Art Block", new Vector3(-1.8f, 0.6f, 2.8f), 1200, 7f, 3, new Color(0.67f, 0.62f, 0.76f));

            var sensor = Primitive("FictionalSensor", PrimitiveType.Cylinder, new Vector3(0f, 0.08f, -1.2f), new Vector3(1.4f, 0.05f, 1.4f), new Color(0.88f, 0.25f, 0.32f));
            director.SetSensor(sensor.transform);

            var alleyEscape = Primitive("AlleyEscape", PrimitiveType.Cylinder, new Vector3(-9f, 0.05f, 1f), new Vector3(1.4f, 0.04f, 1.4f), new Color(0.25f, 0.78f, 0.52f));
            var streetEscape = Primitive("StreetEscape", PrimitiveType.Cylinder, new Vector3(8.5f, 0.05f, -6f), new Vector3(1.4f, 0.04f, 1.4f), new Color(0.34f, 0.62f, 0.9f));
            director.RegisterEscape("alley", alleyEscape.transform);
            director.RegisterEscape("street", streetEscape.transform);

            var lightObject = new GameObject("MoonLight");
            var light = lightObject.AddComponent<Light>();
            light.type = LightType.Directional;
            light.color = new Color(0.72f, 0.78f, 1f);
            light.intensity = 1.25f;
            lightObject.transform.rotation = Quaternion.Euler(42f, -32f, 0f);
            RenderSettings.ambientLight = new Color(0.17f, 0.19f, 0.24f);
        }

        private static void BuildObservationMarkers(GameDirector director, Transform resident)
        {
            var markers = new List<ObservationTarget>
            {
                Marker("ObserveResident", new Vector3(-3.5f, 1.7f, -3.75f), "resident-route", "Schedule", "Window", "Resident crosses the east room on a fixed loop."),
                Marker("ObserveFront", new Vector3(-1.2f, 1.5f, -4.25f), "front-entry", "Entrance", "Front", "Front geometric gate is visible from the street."),
                Marker("ObserveSide", new Vector3(-6.25f, 1.5f, -0.6f), "side-entry", "Entrance", "Side", "Side geometric gate connects to the alley."),
                Marker("ObserveSensor", new Vector3(0f, 1.3f, -3.75f), "sensor-zone", "Sensor", "Hall", "A red fictional sensor marks the center hall."),
                Marker("ObserveEscape", new Vector3(-8.5f, 0.8f, 1f), "alley-escape", "Escape", "Alley", "Green alley marker is an escape route.")
            };
            foreach (var marker in markers) director.RegisterObservation(marker);
        }

        private static ObservationTarget Marker(string name, Vector3 position, string id, string kind, string place, string fact)
        {
            var marker = Primitive(name, PrimitiveType.Sphere, position, Vector3.one * 0.32f, new Color(0.98f, 0.83f, 0.24f));
            var target = marker.AddComponent<ObservationTarget>();
            target.Configure(id, kind, place, fact);
            return target;
        }

        private static void CreateLoot(string id, string label, Vector3 position, int value, float weight, int slots, Color color)
        {
            var item = Primitive(label, PrimitiveType.Cube, position, Vector3.one * 0.45f, color).AddComponent<LootPickup>();
            item.Configure(id, label, value, weight, slots);
        }

        private static GameObject Primitive(string name, PrimitiveType type, Vector3 position, Vector3 scale, Color color)
        {
            var instance = GameObject.CreatePrimitive(type);
            instance.name = name;
            instance.transform.position = position;
            instance.transform.localScale = scale;
            var renderer = instance.GetComponent<Renderer>();
            var shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Unlit/Color");
            renderer.material = new Material(shader) { color = color };
            return instance;
        }
    }
}
