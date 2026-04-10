/* ═══════════════════════════════════════════════
   EPIC Cars — camera.js
   Camera capture module with getUserMedia API.
   Works on desktop (webcam) and mobile (camera).
   ═══════════════════════════════════════════════ */

var _camStream      = null;  /* active MediaStream */
var _camTargetKey   = null;  /* which image slot we're filling */
var _camFacingMode  = 'environment'; /* 'environment' = back, 'user' = front */

/* ═══════════════════════════════════════
   OPEN CAMERA
   Called by the camera button on each image slot.
   key = 'frontside' | 'backside' | etc.
═══════════════════════════════════════ */
function openCamera(key) {
  _camTargetKey = key;

  /* Check browser support */
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Camera not supported on this browser. Use file upload.');
    return;
  }

  var modal = document.getElementById('camera-modal');
  if (!modal) { console.error('[CAM] camera-modal not found in DOM'); return; }

  modal.style.display = 'flex';

  /* Update label */
  var lbl = document.getElementById('cam-slot-label');
  if (lbl) {
    lbl.textContent = 'Capturing: ' + key.replace(/([A-Z])/g,' $1').replace(/^./,function(s){return s.toUpperCase();});
  }

  _startCamera();
}

/* ── Start camera stream ── */
function _startCamera() {
  /* Stop any existing stream */
  _stopStream();

  var constraints = {
    video: {
      facingMode: _camFacingMode,
      width:  { ideal: 1920 },
      height: { ideal: 1080 }
    },
    audio: false
  };

  navigator.mediaDevices.getUserMedia(constraints)
    .then(function(stream) {
      _camStream = stream;
      var video = document.getElementById('cam-video');
      if (!video) return;
      video.srcObject = stream;
      video.play();

      /* Update flip button label */
      var flipBtn = document.getElementById('cam-flip-btn');
      if (flipBtn) {
        flipBtn.textContent = _camFacingMode === 'environment' ? '🤳 Front Camera' : '📷 Rear Camera';
      }

      /* Hide permission notice if shown */
      var notice = document.getElementById('cam-permission-notice');
      if (notice) notice.style.display = 'none';
    })
    .catch(function(err) {
      console.error('[CAM] getUserMedia error:', err);
      var notice = document.getElementById('cam-permission-notice');
      if (notice) {
        notice.style.display = 'block';
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          notice.innerHTML = '🔒 Camera permission denied.<br>Please allow camera access in your browser settings, then try again.';
        } else if (err.name === 'NotFoundError') {
          notice.innerHTML = '📷 No camera found on this device.';
        } else {
          notice.innerHTML = '⚠ Could not start camera: ' + err.message;
        }
      }
    });
}

/* ── Flip camera (front ↔ back) ── */
function flipCamera() {
  _camFacingMode = _camFacingMode === 'environment' ? 'user' : 'environment';
  _startCamera();
}

/* ── Capture photo ── */
function capturePhoto() {
  var video  = document.getElementById('cam-video');
  var canvas = document.getElementById('cam-canvas');
  if (!video || !canvas) return;

  /* Draw current video frame onto canvas */
  canvas.width  = video.videoWidth  || 1280;
  canvas.height = video.videoHeight || 720;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

  /* Get base64 image */
  var dataURL = canvas.toDataURL('image/jpeg', 0.90);

  /* Flash effect */
  var flash = document.getElementById('cam-flash');
  if (flash) {
    flash.style.opacity = '1';
    setTimeout(function(){ flash.style.opacity = '0'; }, 180);
  }

  /* Close camera and apply to slot */
  closeCamera();
  _applyImageToSlot(_camTargetKey, dataURL);
  showToast('Photo captured ✓');
}

/* ── Apply captured image to the form slot ── */
function _applyImageToSlot(key, dataURL) {
  if (!key || !dataURL) return;

  /* Store in the images object used by app.js */
  if (typeof images !== 'undefined') {
    images[key] = dataURL;
  }

  /* Update slot UI */
  var slot = document.getElementById('slot-' + key);
  if (!slot) return;

  var existing = slot.querySelector('.preview-img');
  if (existing) existing.remove();

  var img = document.createElement('img');
  img.className = 'preview-img';
  img.src = dataURL;
  slot.appendChild(img);

  var placeholder = slot.querySelector('.placeholder');
  if (placeholder) placeholder.style.opacity = '0';

  /* Mirror to overview card if this is the front-side image */
  if (key === 'frontside') {
    var thumbWrap = document.getElementById('ov-thumb-wrap');
    if (thumbWrap) {
      thumbWrap.innerHTML = '<img src="' + dataURL + '" '
        + 'style="width:140px;height:96px;border-radius:8px;object-fit:cover;border:1px solid var(--border)"/>';
    }
  }
}

/* ── Close camera modal ── */
function closeCamera() {
  _stopStream();
  var modal = document.getElementById('camera-modal');
  if (modal) modal.style.display = 'none';
}

/* ── Stop all camera tracks ── */
function _stopStream() {
  if (_camStream) {
    _camStream.getTracks().forEach(function(t) { t.stop(); });
    _camStream = null;
  }
  var video = document.getElementById('cam-video');
  if (video) { video.srcObject = null; }
}

/* Close modal on overlay click */
document.addEventListener('DOMContentLoaded', function() {
  var modal = document.getElementById('camera-modal');
  if (modal) {
    modal.addEventListener('click', function(e) {
      if (e.target === modal) closeCamera();
    });
  }
});
