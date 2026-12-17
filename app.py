
import os
import time
import random
from pathlib import Path

from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from google import genai
from google.genai import types
from docx import Document
from io import BytesIO

# Load environment variables
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

app = Flask(__name__)

# Upload configuration
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

ALLOWED_EXTENSIONS = {
    "pdf", "docx", "txt",
    "jpg", "jpeg", "png"
}

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

MODEL_NAME = "gemini-3.5-flash-lite"


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def extract_docx_text(file_bytes):
    document = Document(BytesIO(file_bytes))
    paragraphs = [
        paragraph.text
        for paragraph in document.paragraphs
        if paragraph.text.strip()
    ]
    return "\n".join(paragraphs)


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "answer": "Your file is too large. Please upload a file smaller than 10 MB."
    }), 413


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/ask", methods=["POST"])
def ask():

    question = request.form.get("question", "").strip()
    uploaded_file = request.files.get("file")

    if not question and not uploaded_file:
        return jsonify({
            "answer": "Please enter a question or upload a file."
        }), 400

    if not client:
        return jsonify({
            "answer": "Gemini API key is not configured."
        }), 503

    # Build the student's content
    prompt = (
        "You are LearnAI, a universal AI learning tutor. "
        "Help students understand academic, technical, creative "
        "and practical subjects.\n\n"

        "TEACHING RULES:\n"
        "1. Explain concepts in clear, simple steps.\n"
        "2. Adapt to the student's learning level.\n"
        "3. Use relatable examples wherever useful.\n"
        "4. Use headings and bullet points when helpful.\n"
        "5. Explain programming code clearly.\n"
        "6. Show mathematics calculations step by step.\n"
        "7. Do not invent facts or pretend to know uncertain information.\n"
        "8. If a file is uploaded, base your answer on its readable content.\n"
        "9. If an image contains text or a diagram, describe and explain it.\n\n"
        f"STUDENT'S QUESTION:\n{question or 'Please explain the uploaded material.'}"
    )

    content_parts = [prompt]

    # Process uploaded file
    if uploaded_file and uploaded_file.filename:

        if not allowed_file(uploaded_file.filename):
            return jsonify({
                "answer": "Unsupported file type. Upload PDF, DOCX, TXT, JPG, JPEG or PNG."
            }), 400

        file_bytes = uploaded_file.read()

        if not file_bytes:
            return jsonify({
                "answer": "The uploaded file is empty."
            }), 400

        extension = uploaded_file.filename.rsplit(".", 1)[1].lower()

        try:
            if extension == "docx":
                extracted_text = extract_docx_text(file_bytes)

                if not extracted_text.strip():
                    return jsonify({
                        "answer": "No readable text was found in this DOCX file."
                    }), 400

                content_parts.append(
                    "CONTENT FROM UPLOADED DOCX FILE:\n" + extracted_text
                )

            elif extension == "txt":
                try:
                    extracted_text = file_bytes.decode("utf-8-sig")
                except UnicodeDecodeError:
                    return jsonify({
                        "answer": "This TXT file is not encoded as UTF-8."
                    }), 400

                content_parts.append(
                    "CONTENT FROM UPLOADED TXT FILE:\n" + extracted_text
                )

            elif extension == "pdf":
                content_parts.append(
                    types.Part.from_bytes(
                        data=file_bytes,
                        mime_type="application/pdf"
                    )
                )

            else:
                mime_type = (
                    "image/jpeg"
                    if extension in ("jpg", "jpeg")
                    else "image/png"
                )

                content_parts.append(
                    types.Part.from_bytes(
                        data=file_bytes,
                        mime_type=mime_type
                    )
                )

        except Exception as error:
            print("File processing error:", repr(error))
            return jsonify({
                "answer": "LearnAI could not read this file. Please check the file and try again."
            }), 400

    request_start = time.time()
    response = None

    # Try Gemini up to 3 times
    for attempt in range(3):
        try:
            start_time = time.time()

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=content_parts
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
            print(f"Retrying Gemini in {wait_time:.1f} seconds...")
            time.sleep(wait_time)

    if response is None:
        return jsonify({
            "answer": "LearnAI could not get a response. Please try again."
        }), 503

    answer = response.text or "Sorry, I couldn't generate an answer. Try again."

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
