using System;
using System.Collections.Generic;
using System.Text;
using ThiefGame.Domain;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ThiefGame.Runtime
{
    public sealed class GameDirector : MonoBehaviour
    {
        private readonly Dictionary<string, EntryDoor> _entries = new Dictionary<string, EntryDoor>();
        private readonly Dictionary<string, Transform> _escapes = new Dictionary<string, Transform>();
        private readonly List<ObservationTarget> _observationTargets = new List<ObservationTarget>();
        private readonly ObservationRecorder _notebook = new ObservationRecorder();
        private readonly HeistPlan _plan = new HeistPlan();
        private readonly LootBag _bag = new LootBag(4);
        private readonly List<DetectionResult> _detections = new List<DetectionResult>();

        private FirstPersonController _player;
        private ResidentAgent _resident;
        private Transform _sensor;
        private AbstractLockPuzzle _lockPuzzle;
        private ObservationTarget _gazeTarget;
        private float _gazeSeconds;
        private float _lockCursor;
        private float _soundCooldown;
        private float _escapeSeconds = 35f;
        private string _message = "Look at yellow markers for 1.2s. N: notebook, P: plan.";
        private bool _notebookOpen;
        private bool _resultSuccess;
        private GUIStyle _titleStyle;
        private GUIStyle _bodyStyle;
        private GUIStyle _causeStyle;

        public HeistPhase Phase { get; private set; } = HeistPhase.Scout;
        public bool IsNight => Phase == HeistPhase.LockPuzzle || Phase == HeistPhase.Infiltration || Phase == HeistPhase.Escape;
        public bool CanMove => !_notebookOpen && Phase != HeistPhase.Plan && Phase != HeistPhase.LockPuzzle && Phase != HeistPhase.Result;
        public float SpeedMultiplier => Mathf.Clamp(1f - _bag.Weight * 0.045f, 0.58f, 1f);

        public void Initialize(FirstPersonController player, ResidentAgent resident)
        {
            _player = player;
            _resident = resident;
            _resident.Initialize(this, player.transform);
        }

        public void RegisterEntry(EntryDoor entry) => _entries[entry.Id] = entry;
        public void RegisterEscape(string id, Transform target) => _escapes[id] = target;
        public void RegisterObservation(ObservationTarget target) => _observationTargets.Add(target);
        public void SetSensor(Transform sensor) => _sensor = sensor;

        private void Update()
        {
            _soundCooldown -= Time.deltaTime;
            HandleGlobalInput();
            if (Phase == HeistPhase.Scout && !_notebookOpen) UpdateGaze();
            if (Phase == HeistPhase.LockPuzzle) UpdateLockPuzzle();
            if (Phase == HeistPhase.Infiltration || Phase == HeistPhase.Escape) UpdateInfiltration();
        }

        private void HandleGlobalInput()
        {
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                _notebookOpen = false;
                if (Phase == HeistPhase.Plan) Phase = HeistPhase.Scout;
                LockCursor(CanMove);
            }
            if (Input.GetKeyDown(KeyCode.N) && Phase == HeistPhase.Scout)
            {
                _notebookOpen = !_notebookOpen;
                LockCursor(!_notebookOpen);
            }
            if (Input.GetKeyDown(KeyCode.P) && Phase == HeistPhase.Scout)
            {
                Phase = HeistPhase.Plan;
                _notebookOpen = false;
                LockCursor(false);
            }
            if (Input.GetKeyDown(KeyCode.Q) && IsNight)
            {
                var dropped = _bag.DropLast();
                if (dropped != null) _message = $"Dropped {dropped.Label}. Speed restored.";
            }
            if (Phase == HeistPhase.Result && Input.GetKeyDown(KeyCode.R))
                SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        }

        private void UpdateGaze()
        {
            var ray = new Ray(_player.ViewCamera.transform.position, _player.ViewCamera.transform.forward);
            ObservationTarget seen = null;
            if (Physics.Raycast(ray, out var hit, 25f)) seen = hit.collider.GetComponent<ObservationTarget>();
            if (seen == null)
            {
                _gazeTarget = null;
                _gazeSeconds = 0f;
                return;
            }
            if (_gazeTarget != seen)
            {
                _gazeTarget = seen;
                _gazeSeconds = 0f;
            }
            _gazeSeconds += Time.deltaTime;
            _message = $"Observing {seen.Place}: {Mathf.Min(100, Mathf.RoundToInt(_gazeSeconds / 1.2f * 100f))}%";
            if (_gazeSeconds < 1.2f || _notebook.Has(seen.Id)) return;

            Enum.TryParse(seen.Kind, out ObservationKind kind);
            _notebook.Record(new Observation
            {
                Id = seen.Id,
                Kind = kind,
                TimeLabel = "Day scout",
                PlaceLabel = seen.Place,
                Fact = seen.Fact,
                Confidence = 1f
            });
            _message = $"Recorded: {seen.Fact}";
        }

        private void UpdateLockPuzzle()
        {
            _lockCursor = Mathf.PingPong(Time.time * 0.75f, 1f);
            if (!Input.GetKeyDown(KeyCode.Space)) return;
            var success = _lockPuzzle.TryPulse(_lockCursor);
            _message = success ? $"Pulse aligned ({_lockPuzzle.Hits}/3)." : "Pulse missed. Noise created.";
            if (!success) EmitPlayerSound(_player.transform.position, 0.48f, true);
            if (!_lockPuzzle.IsComplete) return;

            _entries[_plan.EntryId].Open();
            Phase = HeistPhase.Infiltration;
            _message = "Gate open. E: take loot, Q: drop last item, reach planned green exit.";
            LockCursor(true);
        }

        private void UpdateInfiltration()
        {
            if (_sensor != null && Vector3.Distance(_player.transform.position, _sensor.position) < 1.05f)
            {
                var point = _player.transform.position;
                _resident.Receive(new PerceptionStimulus(PerceptionCause.Sensor, 0.46f, false, true, "hall-sensor", Point(point)));
                _sensor.gameObject.SetActive(false);
            }
            if (_resident.State == ResidentState.Reporting)
            {
                Phase = HeistPhase.Escape;
                _escapeSeconds -= Time.deltaTime;
                if (_escapeSeconds <= 0f || Vector3.Distance(_player.transform.position, _resident.transform.position) < 1.15f)
                {
                    Complete(false, "Resident report: escape window expired.");
                    return;
                }
            }
            if (_bag.Items.Count > 0 && _escapes.TryGetValue(_plan.EscapeId, out var escape) && Vector3.Distance(_player.transform.position, escape.position) < 1.5f)
                Complete(true, "Escaped through the planned route.");
        }

        public void EmitPlayerSound(Vector3 position, float strength, bool force = false)
        {
            if (!IsNight || (!force && _soundCooldown > 0f)) return;
            _soundCooldown = 0.45f;
            var distance = Vector3.Distance(position, _resident.transform.position);
            var attenuated = Mathf.Clamp01(strength - distance * 0.035f);
            _resident.Receive(new PerceptionStimulus(PerceptionCause.Sound, attenuated, false, false, "player-movement", Point(position)));
        }

        public void ReportDetection(DetectionResult result, ResidentState state, float suspicion)
        {
            _detections.Add(result);
            _message = $"{result.Cause}: {result.Reason} | {state} {suspicion:P0}";
        }

        public void RefreshResidentState(ResidentState state, float suspicion)
        {
            if (state == ResidentState.Normal && suspicion <= 0f && IsNight)
                _message = "Resident returned to normal patrol.";
        }

        public bool TryTakeLoot(LootItem item)
        {
            if (Phase != HeistPhase.Infiltration && Phase != HeistPhase.Escape) return false;
            if (!_bag.TryAdd(item))
            {
                _message = "Bag has no room. Q drops the last item.";
                return false;
            }
            _message = $"Took {item.Label}: value {item.Value}, weight {item.Weight:0.0}.";
            EmitPlayerSound(_player.transform.position, 0.32f, true);
            return true;
        }

        private void BeginInfiltration()
        {
            Phase = HeistPhase.LockPuzzle;
            _lockPuzzle = new AbstractLockPuzzle(3);
            var spawn = _plan.EntryId == "front" ? new Vector3(0f, 1.05f, -5.4f) : new Vector3(-7.2f, 1.05f, 0.6f);
            _player.transform.position = spawn;
            _message = "Abstract pulse lock: press Space inside the center band three times.";
            LockCursor(false);
        }

        private void Complete(bool success, string message)
        {
            Phase = HeistPhase.Result;
            _resultSuccess = success;
            _message = message;
            LockCursor(false);
        }

        private void LockCursor(bool locked)
        {
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }

        private void OnGUI()
        {
            EnsureStyles();
            GUI.Box(new Rect(18, 16, 520, 104), "", _bodyStyle);
            GUI.Label(new Rect(34, 26, 470, 30), $"FICTIONAL STEALTH PUZZLE | {Phase}", _titleStyle);
            GUI.Label(new Rect(34, 58, 485, 52), _message, _bodyStyle);
            GUI.Label(new Rect(Screen.width - 288, 18, 270, 96), $"Resident: {_resident.State}  {_resident.Suspicion:P0}\nBag: {_bag.UsedSlots}/4  {_bag.Weight:0.0}kg  {_bag.Value} value\nPlan: {_plan.EntryId} -> {_plan.EscapeId}", _causeStyle);
            GUI.Label(new Rect(Screen.width / 2f - 8f, Screen.height / 2f - 12f, 24f, 24f), "+", _titleStyle);

            if (_notebookOpen) DrawNotebook();
            if (Phase == HeistPhase.Plan) DrawPlan();
            if (Phase == HeistPhase.LockPuzzle) DrawLockPuzzle();
            if (Phase == HeistPhase.Result) DrawResult();
        }

        private void DrawNotebook()
        {
            GUI.Box(new Rect(80, 130, Screen.width - 160, Screen.height - 210), "SCOUT NOTEBOOK", _bodyStyle);
            var y = 180f;
            foreach (var item in _notebook.Items)
            {
                GUI.Label(new Rect(110, y, Screen.width - 220, 42), $"[{item.Kind}] {item.PlaceLabel} / {item.TimeLabel}\nFACT: {item.Fact}", _bodyStyle);
                y += 54f;
            }
            if (_notebook.Items.Count == 0) GUI.Label(new Rect(110, y, 600, 40), "No facts recorded. Look at yellow markers for 1.2 seconds.", _bodyStyle);
            GUI.Label(new Rect(110, Screen.height - 115, 600, 30), "N or Esc: close", _bodyStyle);
        }

        private void DrawPlan()
        {
            var rect = new Rect(Screen.width / 2f - 270f, 150f, 540f, 360f);
            GUI.Box(rect, "PLAN THE NIGHT RUN", _bodyStyle);
            GUI.Label(new Rect(rect.x + 30, rect.y + 55, 480, 76), "Choose one of two abstract entry routes and one of two escape markers.\nThe notebook informs the choice but never marks a correct answer.", _bodyStyle);
            if (GUI.Button(new Rect(rect.x + 30, rect.y + 145, 220, 46), "ENTRY: FRONT")) _plan.EntryId = "front";
            if (GUI.Button(new Rect(rect.x + 290, rect.y + 145, 220, 46), "ENTRY: SIDE")) _plan.EntryId = "side";
            if (GUI.Button(new Rect(rect.x + 30, rect.y + 205, 220, 46), "ESCAPE: ALLEY")) _plan.EscapeId = "alley";
            if (GUI.Button(new Rect(rect.x + 290, rect.y + 205, 220, 46), "ESCAPE: STREET")) _plan.EscapeId = "street";
            GUI.Label(new Rect(rect.x + 30, rect.y + 265, 480, 32), $"Selected: {_plan.EntryId} -> {_plan.EscapeId}", _titleStyle);
            if (GUI.Button(new Rect(rect.x + 130, rect.y + 310, 280, 38), "START ABSTRACT LOCK PUZZLE")) BeginInfiltration();
        }

        private void DrawLockPuzzle()
        {
            var x = Screen.width / 2f - 250f;
            var y = Screen.height - 170f;
            GUI.Box(new Rect(x, y, 500f, 110f), "ABSTRACT PULSE LOCK", _bodyStyle);
            GUI.Box(new Rect(x + 40f, y + 52f, 420f, 22f), "");
            GUI.color = new Color(0.25f, 0.85f, 0.48f);
            GUI.DrawTexture(new Rect(x + 40f + 420f * 0.42f, y + 52f, 420f * 0.16f, 22f), Texture2D.whiteTexture);
            GUI.color = Color.white;
            GUI.DrawTexture(new Rect(x + 40f + 420f * _lockCursor - 3f, y + 47f, 6f, 32f), Texture2D.whiteTexture);
            GUI.Label(new Rect(x + 40, y + 79, 420, 28), $"SPACE in center band | aligned {_lockPuzzle.Hits}/3 | noise {_lockPuzzle.Misses}", _bodyStyle);
        }

        private void DrawResult()
        {
            var rect = new Rect(Screen.width / 2f - 285f, 130f, 570f, 440f);
            GUI.Box(rect, _resultSuccess ? "ESCAPED" : "SOFT FAILURE", _bodyStyle);
            GUI.Label(new Rect(rect.x + 30, rect.y + 55, 510, 34), $"Recovered value: {_bag.Value} | Items: {_bag.Items.Count}", _titleStyle);
            var builder = new StringBuilder();
            builder.AppendLine("Detection cause feedback:");
            if (_detections.Count == 0) builder.AppendLine("No detection events recorded.");
            else
            {
                var start = Mathf.Max(0, _detections.Count - 6);
                for (var i = start; i < _detections.Count; i++)
                    builder.AppendLine($"- {_detections[i].Cause}: {_detections[i].SourceId} / {_detections[i].Reason}");
            }
            GUI.Label(new Rect(rect.x + 30, rect.y + 105, 510, 220), builder.ToString(), _causeStyle);
            GUI.Label(new Rect(rect.x + 30, rect.y + 335, 510, 55), "Scout facts are preserved conceptually; this greybox restarts the scene.\nR: retry with another route.", _bodyStyle);
        }

        private void EnsureStyles()
        {
            if (_titleStyle != null) return;
            _titleStyle = new GUIStyle(GUI.skin.label) { fontSize = 18, fontStyle = FontStyle.Bold, normal = { textColor = new Color(0.96f, 0.8f, 0.32f) } };
            _bodyStyle = new GUIStyle(GUI.skin.box) { fontSize = 15, alignment = TextAnchor.UpperLeft, wordWrap = true, padding = new RectOffset(16, 16, 12, 12), normal = { textColor = Color.white } };
            _causeStyle = new GUIStyle(_bodyStyle) { normal = { textColor = new Color(0.65f, 0.9f, 0.96f) } };
        }

        private static WorldPoint Point(Vector3 point) => new WorldPoint(point.x, point.y, point.z);
    }
}
