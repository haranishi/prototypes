using UnityEngine;

namespace ThiefGame.Runtime
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class FirstPersonController : MonoBehaviour
    {
        private CharacterController _controller;
        private Camera _camera;
        private GameDirector _director;
        private float _pitch;
        private Vector3 _velocity;

        public Camera ViewCamera => _camera;

        public void SetCamera(Camera viewCamera)
        {
            _camera = viewCamera;
        }

        private void Start()
        {
            _controller = GetComponent<CharacterController>();
            _director = FindFirstObjectByType<GameDirector>();
            Cursor.lockState = CursorLockMode.Locked;
            Cursor.visible = false;
        }

        private void Update()
        {
            if (_director == null || !_director.CanMove) return;

            var yaw = Input.GetAxis("Mouse X") * 2.2f;
            var lookY = Input.GetAxis("Mouse Y") * 2.2f;
            transform.Rotate(0f, yaw, 0f);
            _pitch = Mathf.Clamp(_pitch - lookY, -78f, 78f);
            _camera.transform.localRotation = Quaternion.Euler(_pitch, 0f, 0f);

            var input = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
            input = Vector2.ClampMagnitude(input, 1f);
            var running = Input.GetKey(KeyCode.LeftShift);
            var speed = (running ? 5.2f : 3.4f) * _director.SpeedMultiplier;
            var planar = (transform.right * input.x + transform.forward * input.y) * speed;
            _velocity.y += Physics.gravity.y * Time.deltaTime;
            if (_controller.isGrounded && _velocity.y < 0f) _velocity.y = -1.5f;
            _controller.Move((planar + Vector3.up * _velocity.y) * Time.deltaTime);

            if (running && input.sqrMagnitude > 0.1f)
                _director.EmitPlayerSound(transform.position, 0.36f);

            if (Input.GetKeyDown(KeyCode.E)) TryInteract();
        }

        private void TryInteract()
        {
            if (!Physics.Raycast(_camera.transform.position, _camera.transform.forward, out var hit, 2.5f)) return;
            var interactable = hit.collider.GetComponent<IPrototypeInteractable>();
            interactable?.Interact(_director);
        }
    }
}
