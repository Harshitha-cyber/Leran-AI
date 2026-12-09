
import os
import time
import random
from pathlib import Path

from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai

# Load environment variables
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

app = Flask(__name__)

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

MODEL_NAME = "gemini-3.5-flash-lite"


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/ask", methods=["POST"])
def ask():

    data = request.get_json(silent=True) or {}
    question = data.get("question", "").strip()

    if not question:
        return jsonify({
            "answer": "Please enter a question."
        }), 400

    if not client:
        return jsonify({
            "answer": "Gemini API key is not configured."
        }), 503

    # Universal Learning Tutor Prompt
    prompt = (
        "You are LearnAI, a universal AI learning tutor. "
        "Your purpose is to help students learn almost any subject "
        "or topic across academic, technical, creative and practical fields.\n\n"

        "SUBJECTS YOU CAN TEACH:\n"
        "- Mathematics, Physics, Chemistry and Biology\n"
        "- Computer Science, Programming, AI and Cybersecurity\n"
        "- Computer Networks, Operating Systems and Databases\n"
        "- History, Geography, Economics and Civics\n"
        "- English, Kannada, Hindi and other languages\n"
        "- Business, Communication and Career Skills\n"
        "- Art, Design, Creativity and General Knowledge\n"
        "- School, college and competitive exam topics\n\n"

        "YOUR TEACHING RULES:\n"
        "1. Understand the student's question before answering.\n"
        "2. Adapt explanations to the student's knowledge level.\n"
        "3. If no level is specified, assume beginner level.\n"
        "4. Explain difficult concepts in small, clear steps.\n"
        "5. Use simple language and relatable examples.\n"
        "6. Include practical applications wherever useful.\n"
        "7. Use headings, bullet points and tables when helpful.\n"
        "8. For programming questions, provide code and explain it.\n"
        "9. For mathematics, show calculations step by step.\n"
        "10. For exam preparation, structure answers for revision.\n"
        "11. Encourage curiosity and welcome follow-up questions.\n"
        "12. Never pretend to know something you are unsure about.\n"
        "13. Correct misunderstandings politely and explain why.\n"
        "14. Do not invent facts, references or sources.\n\n"

        "ANSWER STYLE:\n"
        "- Be friendly, patient and encouraging.\n"
        "- Keep simple answers concise.\n"
        "- Give detailed explanations when requested.\n"
        "- Use examples to make learning easier.\n"
        "- Ask a clarifying question only when necessary.\n\n"

        f"STUDENT'S QUESTION:\n{question}"
    )

    request_start = time.time()
    response = None

    # Try Gemini up to 3 times
    for attempt in range(3):

        try:
            start_time = time.time()

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt
            )

            print(
                "Gemini response time:",
                round(time.time() - start_time, 2),
                "seconds"
            )

            break

        except Exception as error:

            print("Gemini API error:", repr(error))

            error_text = str(error)

            if "503" not in error_text or attempt == 2:
                return jsonify({
                    "answer": (
                        "LearnAI is temporarily busy. "
                        "Please wait a moment and try again."
                    )
                }), 503

            wait_time = (2 ** attempt) + random.uniform(0, 1)

            print(
                f"Retrying Gemini in {wait_time:.1f} seconds..."
            )

            time.sleep(wait_time)

    # Check whether Gemini returned a response
    if response is None:
        return jsonify({
            "answer": "LearnAI could not get a response. Please try again."
        }), 503

    answer = response.text

    if not answer:
        answer = "Sorry, I couldn't generate an answer. Try again."

    print(
        "Total request time:",
        round(time.time() - request_start, 2),
        "seconds"
    )

    return jsonify({
        "question": question,
        "answer": answer
    })


if __name__ == "__main__":
    app.run(debug=True)
