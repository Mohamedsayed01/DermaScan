
# DermaCheck standalone inference. Not a medical device; output is NOT a diagnosis.
import io, math, numpy as np, torch, timm
from PIL import Image, ImageOps
from torchvision import transforms as T

DISCLAIMER = ("This is an automated, preliminary suggestion for information only. It is NOT a medical diagnosis. "
              "Please consult a qualified healthcare professional about any skin concern.")

def _lap_var(img):
    g = np.asarray(img.convert("L").resize((256, 256)), dtype=np.float32)
    k = g[1:-1, 1:-1] * -4 + g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]
    return float(k.var())

class _Net(torch.nn.Module):
    def __init__(self, arch, n):
        super().__init__()
        self.backbone = timm.create_model(arch, pretrained=False, num_classes=n)
        self.ood_head = torch.nn.Linear(self.backbone.num_features, 1)
    def forward(self, x):
        f = self.backbone.forward_head(self.backbone.forward_features(x), pre_logits=True)
        return self.backbone.get_classifier()(f), self.ood_head(f).squeeze(1), f

class _Ens(torch.nn.Module):
    def __init__(self, members, n):
        super().__init__(); self.nets = torch.nn.ModuleList()
        for m in members:
            net = _Net(m["arch"], n); net.load_state_dict(m["state"]); self.nets.append(net)
    def forward(self, x):
        outs = [net(x) for net in self.nets]
        return tuple(torch.stack([o[i] for o in outs]).mean(0) for i in range(3))

class DermaPredictor:
    def __init__(self, bundle_path, device=None):
        b = torch.load(bundle_path, map_location="cpu", weights_only=False); self.b = b
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        if b.get("members"): self.net = _Ens(b["members"], len(b["classes"]))
        else: self.net = _Net(b["arch"], len(b["classes"])); self.net.load_state_dict(b["state"])
        self.net.to(self.device).eval()
        self.classes = b["classes"]; self.T = float(b["temperature"]); self.bias = np.asarray(b.get("logit_bias", [0.0] * len(b["classes"])), dtype=np.float64)
        self.tf = T.Compose([T.Resize((b["img_size"], b["img_size"]), interpolation=T.InterpolationMode.BICUBIC), T.ToTensor(), T.Normalize(b["mean"], b["std"])])
        self.mu = np.asarray(b["maha_mu"], dtype=np.float64); self.prec = np.asarray(b["maha_prec"], dtype=np.float64)

    def _prep_stats(self, im):
        w, h = im.size; s = self.b["store_max_side"] / max(w, h)
        im2 = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS) if s < 1 else im
        return _lap_var(im2), float(np.asarray(im2.convert("L")).mean()), w, h

    @torch.no_grad()
    def predict(self, image):
        # image: path | bytes | PIL.Image
        try:
            if isinstance(image, (bytes, bytearray)): image = Image.open(io.BytesIO(image))
            elif isinstance(image, str): image = Image.open(image)
            image.load(); im = ImageOps.exif_transpose(image).convert("RGB")
        except Exception:
            return dict(status="unknown", label=None, confidence=None, probabilities=None, reasons=["could not read image"], disclaimer=DISCLAIMER)
        reasons = []; q = self.b["quality"]; sharp, bright, w, h = self._prep_stats(im)
        if min(w, h) < q["min_side"]: reasons.append("image too small")
        if sharp < q["min_sharp"]: reasons.append("image too blurry")
        if bright < q["min_bright"]: reasons.append("image too dark")
        if bright > q["max_bright"]: reasons.append("image over-exposed")
        x = self.tf(im).unsqueeze(0).to(self.device)
        logits, ood, f = self.net(x)
        if self.b.get("tta", False):
            n_v = 1
            for dims in [[3], [2], [2, 3]][: max(int(self.b.get("tta_views", 2)) - 1, 1)]:
                l2, o2, f2 = self.net(torch.flip(x, dims=dims)); logits, ood, f = logits + l2, ood + o2, f + f2; n_v += 1
            logits, ood, f = logits / n_v, ood / n_v, f / n_v
        z0 = (logits[0].double().cpu().numpy() + self.bias) / self.T; zm = z0.max(); z = z0 - zm; p = np.exp(z); p /= p.sum()
        fe = f[0].double().cpu().numpy(); d = min(float((fe - m) @ self.prec @ (fe - m)) for m in self.mu)
        sc = dict(msp=float(p.max()), maha=-d, energy=float(self.T * (zm + np.log(np.exp(z).sum()))), oodh=float(1 / (1 + math.exp(-float(ood[0])))))
        msg = {"msp": "model not confident enough", "maha": "image does not look like the skin conditions this tool knows",
               "energy": "image looks unfamiliar", "oodh": "image does not look like the skin conditions this tool knows"}
        for k in self.b["policy"]["keys"]:
            if sc[k] < self.b["policy"]["thresholds"][k]: reasons.append(msg[k])
        probs = {c: round(float(v), 4) for c, v in zip(self.classes, p)}; top = int(p.argmax())
        if reasons: return dict(status="unknown", label=None, confidence=round(float(p.max()), 4), probabilities=probs, reasons=sorted(set(reasons)), disclaimer=DISCLAIMER)
        return dict(status="ok", label=self.classes[top], confidence=round(float(p[top]), 4), probabilities=probs, reasons=[], disclaimer=DISCLAIMER)

if __name__ == "__main__":
    import sys, json
    pr = DermaPredictor(sys.argv[1]); print(json.dumps(pr.predict(sys.argv[2]), indent=2))
