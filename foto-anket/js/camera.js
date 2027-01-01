/**
 * FotoAnket — Canlı Kamera Kontrolcüsü (WebRTC getUserMedia)
 * Arka/ön kamera geçişi, izin hatası yönetimi ve güvenli kaynak temizliği.
 */

export class CameraController {
  constructor(videoElement) {
    this.videoEl = videoElement;
    this.stream = null;
    this.facingMode = "environment"; // varsayılan: arka kamera
    this.isActive = false;
  }

  static isSupported() {
    return Boolean(
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function"
    );
  }

  async start(facingMode = this.facingMode) {
    this.stop();
    this.facingMode = facingMode;

    if (!CameraController.isSupported()) {
      throw new Error(
        "Bu tarayıcıda canlı kamera desteklenmiyor (HTTPS gerekli olabilir). Aşağıdan galeriden veya cihaz kamerasından fotoğraf ekleyebilirsiniz."
      );
    }

    const constraintsList = [
      {
        video: {
          facingMode: { ideal: this.facingMode },
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
        audio: false,
      },
      {
        video: true,
        audio: false,
      },
    ];

    let lastError = null;
    for (const constraints of constraintsList) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
          break;
        }
      }
    }

    if (!this.stream) {
      const msg = this._friendlyError(lastError);
      throw new Error(msg);
    }

    this.videoEl.srcObject = this.stream;
    this.videoEl.setAttribute("playsinline", "true");
    this.videoEl.muted = true;
    await this.videoEl.play();
    this.isActive = true;

    const settings = this.stream.getVideoTracks()[0]?.getSettings?.() || {};
    if (settings.facingMode === "user" || settings.facingMode === "environment") {
      this.facingMode = settings.facingMode;
    }

    return {
      facingMode: this.facingMode,
      isMirrored: this.facingMode === "user",
    };
  }

  async flip() {
    const nextMode = this.facingMode === "environment" ? "user" : "environment";
    return this.start(nextMode);
  }

  stop() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    this.isActive = false;
  }

  _friendlyError(err) {
    if (!err) return "Kamera başlatılamadı.";
    switch (err.name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
        return "Kamera izni reddedildi. Tarayıcı ayarlarından izin verebilir veya galeriden fotoğraf seçebilirsiniz.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "Cihazda kullanılabilir kamera bulunamadı. Galeriden fotoğraf ekleyebilirsiniz.";
      case "NotReadableError":
      case "TrackStartError":
        return "Kamera başka bir uygulama tarafından kullanılıyor olabilir.";
      case "OverconstrainedError":
        return "Seçilen kamera modu desteklenmiyor.";
      default:
        return "Kamera açılamadı. Cihaz kamerası/galeri butonunu kullanabilirsiniz.";
    }
  }
}
