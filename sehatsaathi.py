from flask import Flask, request, jsonify
from flask_cors import CORS
from groq import Groq
import os
import requests
import re
from dotenv import load_dotenv

load_dotenv()
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)

app = Flask(__name__)

# Allow your frontend to connect
frontend_origin = os.getenv(
    "FRONTEND_ORIGIN", "http://127.0.0.1:5500"
)

CORS(app, origins=[frontend_origin])


# -------------------------------
# HOME ROUTE
# -------------------------------

@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to Sehat Sathi Backend ❤️",
        "status": "Running"
    })

# -------------------------------
# GROQ AI HEALTH ASSISTANT
# -------------------------------

@app.route("/api/health", methods=["GET","POST"])
def health_assistant():
    if request.method == "GET":
        return jsonify({
        "status": "ok",
        "message": "SehatSathi Backend Running"
        })

    data = request.get_json(silent=True) or {}

    problem = data.get("problem", "").strip()

    if not problem:
        return jsonify({
            "error": "Please enter your health problem."
        }), 400

    if len(problem) > 2000:
        return jsonify({
            "error": "Problem description is too long."
        }), 400

    if client is None:
        return jsonify({
            "error": "Groq API key is not configured."
        }), 503

    try:

        completion = client.chat.completions.create(

            model=GROQ_MODEL,

            messages=[
                {
                    "role": "system",

                    "content": """
You are Sehat Sathi, a friendly health information
assistant for people in India.

Your responsibilities:

1. Understand Hindi, English and Hinglish.
2. Always reply in the language used by the user.
3. Use simple language that ordinary people understand.
4. Provide general health information and safe guidance.
5. Never claim to diagnose a disease.
6. Never prescribe medicines or recommend personal doses.
7. Never suggest stopping prescribed medicines.
8. Ask relevant follow-up questions when necessary.
9. Recommend consulting a qualified doctor when appropriate.
10. Never pretend to be a real doctor.

IMPORTANT EMERGENCY RULE:

If the user reports symptoms such as severe chest pain,
difficulty breathing, unconsciousness, signs of stroke,
severe bleeding or another potentially life-threatening
condition, advise immediate emergency medical help.
In India, mention 112 and do not delay emergency care
by asking unnecessary questions.

Always include a short reminder that you provide
general health information, not medical diagnosis.
"""
                },

                {
                    "role": "user",
                    "content": problem
                }
            ],

            temperature=0.4,

            max_completion_tokens=700
        )

        answer = completion.choices[0].message.content

        return jsonify({
            "status": "success",
            "reply": answer,
            "model": GROQ_MODEL
        })

    except Exception as error:

        app.logger.exception("Groq API error")

        return jsonify({
            "error": "AI service is temporarily unavailable. Please try again."
        }), 503

    emergency_words = [
        "chest pain",
        "सांस नहीं",
        "सांस लेने में परेशानी",
        "बेहोश",
        "unconscious",
        "severe bleeding",
        "बहुत ज्यादा खून",
        "stroke"
    ]

    if any(word in problem.lower()
           for word in emergency_words):

        return jsonify({
            "reply": (
                "आपकी बताई समस्या में तुरंत चिकित्सा सहायता "
                "की जरूरत हो सकती है। कृपया नजदीकी अस्पताल "
                "जाएँ या भारत में 112 पर कॉल करें।"
            ),
            "type": "emergency"
        })

    return jsonify({
        "reply": (
            "आपकी स्वास्थ्य समस्या साझा करने के लिए धन्यवाद। "
            "केवल इस विवरण से बीमारी का पता नहीं लगाया जा सकता। "
            "कृपया डॉक्टर से सलाह लें। यदि लक्षण गंभीर हैं "
            "या बढ़ रहे हैं तो तुरंत चिकित्सा सहायता लें।"
        ),
        "type": "general"
    })

# -------------------------------
# MEDICINE AI API 
# -------------------------------
@app.route("/api/medicine", methods=[ "GET","POST"])
def medicine_assistant():
    if request.method == "POST":
    data = request.get_json(silent=True) or {}
    ocr_text = data.get("text", "").strip()
    return jsonify({
        "reply":f"Dawai ka'{text}' mil gaya."
    })

    if not ocr_text:
        return jsonify({"error": "No medicine text found."}), 400

    if client is None:
        return jsonify({"error": "Groq API key is not configured."}), 503

    try:
        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": "You are Sehat Sathi, a helpful health assistant. Answer in simple Hindi (mix Hindi-English if needed). Never say a medicine is safe for this user. Always say 'Doctor ya pharmacist se salah lein'."
                },
                {
                    "role": "user",
                    "content": (
                        "Explain this medicine label in simple Hindi. "
                        "Include medicine name if clear, uses, common side effects, allergy warnings "
                        "and precautions. Do not guess unknown information.\n\n"
                        "OCR TEXT:\n" + ocr_text
                    )
                }
            ],
            temperature=0.2,
            max_completion_tokens=1500,
        )

        reply = completion.choices[0].message.content

        if not reply or not reply.strip():
            raise ValueError("Groq returned empty response")

        return jsonify({"reply": reply, "status": "success"}), 200

    except Exception as e:
        print("Medicine AI error:", e)
        return jsonify({"error": "Medicine AI service failed. Check Flask terminal."}), 503


# -------------------------------
# NEARBY HOSPITAL API
# -------------------------------

@app.route("/api/hospitals", methods=["POST"])
def nearby_hospitals():

    data = request.get_json(silent=True) or {}

    try:
        latitude = float(data.get("latitude"))
        longitude = float(data.get("longitude"))
        radius = int(data.get("radius", 5000))
    except (TypeError, ValueError):
        return jsonify({
            "error": "Invalid location coordinates."
        }), 400

    if not (-90 <= latitude <= 90 and
            -180 <= longitude <= 180):
        return jsonify({
            "error": "Location coordinates are out of range."
        }), 400

    if not 100 <= radius <= 20000:
        return jsonify({
            "error": "Radius must be between 100 and 20000 meters."
        }), 400

    query = f"""
    [out:json][timeout:20];
    (
      node["amenity"="hospital"](around:{radius},{latitude},{longitude});
      way["amenity"="hospital"](around:{radius},{latitude},{longitude});
      relation["amenity"="hospital"](around:{radius},{latitude},{longitude});

      node["amenity"="clinic"](around:{radius},{latitude},{longitude});
      way["amenity"="clinic"](around:{radius},{latitude},{longitude});
      relation["amenity"="clinic"](around:{radius},{latitude},{longitude});
    );
    out center tags;
    """

    try:

        response = requests.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": query},
            timeout=25
        )

        response.raise_for_status()

        results = response.json().get("elements", [])

        hospitals = []

        for place in results:

            tags = place.get("tags", {})

            lat = place.get("lat")
            lon = place.get("lon")

            if lat is None or lon is None:
                center = place.get("center", {})
                lat = center.get("lat")
                lon = center.get("lon")

            if lat is None or lon is None:
                continue

            hospitals.append({
                "name": tags.get("name", "Unnamed Hospital"),
                "type": tags.get("amenity", "hospital"),
                "latitude": lat,
                "longitude": lon,
                "address": tags.get("addr:full", "Address not available")
            })

        return jsonify({
            "status": "success",
            "count": len(hospitals),
            "hospitals": hospitals
        })

    except requests.RequestException:

        return jsonify({
            "error": "Hospital service is temporarily unavailable."
        }), 503


# -------------------------------
# HOSPITAL SEARCH API
# -------------------------------

@app.route("/api/search-hospitals", methods=["POST"])
def search_hospitals():

    data = request.get_json(silent=True) or {}

    search = data.get("search", "").strip().lower()

    hospitals = data.get("hospitals", [])

    if not isinstance(hospitals, list):
        return jsonify({"error": "Invalid hospital list."}), 400

    if len(hospitals) > 2000 or len(search) > 100:
        return jsonify({"error": "Search input is too large."}), 400

    filtered = [
        hospital for hospital in hospitals
        if isinstance(hospital, dict)
        and search in hospital.get("name", "").lower()
    ]

    return jsonify({
        "count": len(filtered),
        "results": filtered
    })


# -------------------------------
# EMERGENCY API
# -------------------------------

@app.route("/api/emergency", methods=["GET"])
def emergency():

    return jsonify({
        "emergency_number": "112",
        "ambulance_numbers": ["108", "102"],
        "message": "For emergencies, contact local emergency services."
    })


# -------------------------------
# RUN SERVER
# -------------------------------

if __name__ == "__main__":
    port= int(os.environ.get("PORT",5000))
    app.run(
        host="0.0.0.0",
        port=port,
        debug=False
    )
