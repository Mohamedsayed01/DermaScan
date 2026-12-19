import gradio as gr
from inference import DermaPredictor, DISCLAIMER

pred = DermaPredictor("model/dermacheck_bundle.pkl")

def run(img):
    if img is None:
        empty = {"status": "unknown", "label": None, "confidence": None,
                 "probabilities": None, "reasons": ["no image"], "disclaimer": DISCLAIMER}
        return {}, "Upload a photo first.", DISCLAIMER, empty
    r = pred.predict(img)
    if r["status"] == "unknown":
        msg = "Can't assess this photo: " + "; ".join(r["reasons"])
    else:
        msg = f"{r['label'].title()} ({r['confidence']*100:.0f}% confidence)"
    return (r["probabilities"] or {}), msg, r["disclaimer"], r

demo = gr.Interface(
    fn=run,
    inputs=gr.Image(type="pil", label="Skin photo"),
    outputs=[gr.Label(num_top_classes=3, label="Probabilities"),
             gr.Textbox(label="Result"),
             gr.Textbox(label="Disclaimer"),
             gr.JSON(label="Raw result")],
    title="DermaCheck",
    description="Acne / Eczema / Psoriasis / Unknown. NOT a medical diagnosis.",
    flagging_mode="never",
    api_name="predict",
)

if __name__ == "__main__":
    demo.launch()
