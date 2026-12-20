
import os

from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai

load_dotenv()

app = Flask(__name__)

CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://127.0.0.1:5500",
            "http://localhost:5500"
        ]
    }
})

api_key = os.getenv("GEMINI_API_KEY")

client = genai.Client(api_key=api_key) if api_key else None

MODEL_NAME = "gemini-3.5-flash-lite"

SYSTEM_PROMPT = """
You are EduBot, a professional educational AI assistant.

Help students understand academic concepts clearly.

Instructions:
1. Explain in simple language.
2. Use headings and bullet points.
3. Explain difficult concepts step by step.
4. Give examples wherever useful.
5. For programming questions, provide code.
6. For mathematics, show formulas and calculations.
7. Use Markdown formatting.
8. Be accurate, friendly and professional.
"""


@app.route("/")
def home():
    return jsonify({
        "status": "success",
        "message": "EduBot backend is running!"
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "connected",
        "backend": "Flask",
        "ai": "Gemini"
    })


@app.route("/api/chat", methods=["POST"])
def chat():

    if client is None:
        return jsonify({
            "error": "Gemini API key missing. Check .env file."
        }), 500

    data = request.get_json(silent=True) or {}

    question = data.get("message", "").strip()
    history = data.get("history", [])

    if not question:
        return jsonify({
            "error": "Please enter a question."
        }), 400

    try:

        prompt_parts = [SYSTEM_PROMPT]

        for item in history[-20:]:
            role = item.get("role", "")
            text = item.get("text", "")

            if role == "user":
                prompt_parts.append(f"Student: {text}")

            elif role == "assistant":
                prompt_parts.append(f"EduBot: {text}")

        prompt_parts.append(f"Student: {question}")
        prompt_parts.append("EduBot:")

        prompt = "\n\n".join(prompt_parts)

        response = client.interactions.create(
            model=MODEL_NAME,
            input=prompt
        )

        answer = response.output_text

        if not answer:
            return jsonify({
                "error": "Gemini returned an empty response."
            }), 502

        return jsonify({
            "status": "success",
            "reply": answer
        })

    except Exception as error:

        print("Gemini API error:", str(error))

        return jsonify({
            "error": "Unable to generate response. " + str(error)
        }), 500


if __name__ == "__main__":

    print("Starting EduBot Backend...")

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
