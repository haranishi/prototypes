using ThiefGame.Domain;
using UnityEngine;

namespace ThiefGame.Runtime
{
    public sealed class ResidentAgent : MonoBehaviour
    {
        private readonly DetectionResolver _resolver = new DetectionResolver();
        private readonly ResidentMind _mind = new ResidentMind();
        private GameDirector _director;
        private Transform _player;
        private Vector3[] _patrol;
        private int _patrolIndex;
        private float _senseCooldown;
        private float _timeWithoutEvidence;

        public ResidentState State => _mind.State;
        public float Suspicion => _mind.Suspicion;

        public void SetPatrol(Vector3 first, Vector3 second)
        {
            _patrol = new[] { first, second };
        }

        public void Initialize(GameDirector director, Transform player)
        {
            _director = director;
            _player = player;
        }

        private void Update()
        {
            if (_director == null || !_director.IsNight) return;
            Move();
            _senseCooldown -= Time.deltaTime;
            _timeWithoutEvidence += Time.deltaTime;
            if (_senseCooldown <= 0f)
            {
                _senseCooldown = 0.25f;
                CheckSight();
            }
            if (_timeWithoutEvidence > 1f)
            {
                _mind.Tick(Time.deltaTime);
                _director.RefreshResidentState(_mind.State, _mind.Suspicion);
            }
        }

        public void Receive(PerceptionStimulus stimulus)
        {
            var result = _resolver.Resolve(stimulus);
            if (!result.Detected) return;
            _timeWithoutEvidence = 0f;
            _mind.Apply(result);
            _director.ReportDetection(result, _mind.State, _mind.Suspicion);
        }

        private void Move()
        {
            if (_patrol == null || _patrol.Length == 0 || _mind.State == ResidentState.Reporting) return;
            var target = _mind.State >= ResidentState.Investigating
                ? new Vector3(_mind.LastKnownPosition.X, transform.position.y, _mind.LastKnownPosition.Z)
                : _patrol[_patrolIndex];
            var direction = target - transform.position;
            direction.y = 0f;
            if (direction.magnitude < 0.2f)
            {
                if (_mind.State < ResidentState.Investigating) _patrolIndex = (_patrolIndex + 1) % _patrol.Length;
                return;
            }
            transform.position += direction.normalized * (State >= ResidentState.Alert ? 2.4f : 1.25f) * Time.deltaTime;
            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(direction), 8f * Time.deltaTime);
        }

        private void CheckSight()
        {
            var origin = transform.position + Vector3.up * 0.65f;
            var target = _player.position + Vector3.up * 0.9f;
            var offset = target - origin;
            var distance = offset.magnitude;
            if (distance > 9f || Vector3.Angle(transform.forward, offset) > 48f) return;

            var clear = Physics.Raycast(origin, offset.normalized, out var hit, distance + 0.1f) && hit.transform.root == _player.root;
            var strength = Mathf.Clamp01(0.28f + (9f - distance) / 12f);
            Receive(Stimulus(PerceptionCause.Sight, strength, clear, false, "resident-eyes", target));
        }

        private static PerceptionStimulus Stimulus(PerceptionCause cause, float strength, bool lineOfSight, bool armed, string source, Vector3 point)
        {
            return new PerceptionStimulus(cause, strength, lineOfSight, armed, source, new WorldPoint(point.x, point.y, point.z));
        }
    }
}
