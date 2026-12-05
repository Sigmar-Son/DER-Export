# Probe: time-to-headers and time-to-first-byte for SSE through the public ingress
import os, time, uuid, requests
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
for i in range(5):
    sid = f"TEST_probe_{uuid.uuid4().hex[:6]}"
    t0 = time.time()
    r = requests.get(f"{BASE_URL}/api/sse/session/{sid}", stream=True, timeout=(10, 30))
    th = time.time() - t0
    it = r.iter_lines(decode_unicode=True)
    first = None
    for line in it:
        if line:
            first = line
            break
    tb = time.time() - t0
    print(f"run{i}: headers={th:.2f}s first_data={tb:.2f}s line={first} ctype={r.headers.get('content-type')} xaccel={r.headers.get('x-accel-buffering')}")
    r.close()
