console.log("Hello sehat sathi");
console.log("Sehat Sathi is ready");
const startbutton=document.getElementById("startSpeakingBtn");
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){
    const recognition=new SpeechRecognition();
    recognition.lang="hi-IN";               //  for speaking code
    recognition.continuous=false;
    recognition.interimResults=false;
    startbutton.addEventListener("click",function(){
        recognition.start();
        startbutton.textContent="🎤Listening...";
    });
    recognition.onresult=function(event){
        const spokenText=event.results[0][0].transcript.trim();
           // console.log("You said :",spokenText);
            document.getElementById("spokenText").textContent=spokenText;
            window.userHealthProblem=spokenText;
            sendHealthProblem(spokenText);
        //startbutton.textContent="🎤Start Speaking";
    };
    recognition.onerror=function(event){
        console.log("Microphone error:",event.error);
        startbutton.textContent="🎤Start Speaking";
    };
}
else{
console.log("Speech recognition is not supported in this browser.");
    }

    const submitButton=document.getElementById("submitProblemBtn");
    const typedProblem=document.getElementById("typedProblem");
    const typedText=document.getElementById("typedText");
    submitButton.addEventListener("click",function(){           //for text messages
        const problem=typedProblem.value.trim();
        if(problem==""){
            typedText.textContent="Please type problem first.";
        }
        else{
            typedText.textContent="Your problem:"+problem;
            window.userHealthProblem=problem;
            sendHealthProblem(problem);
        }
    });

    //MEDICAL SCANNER

    const medicinePhoto=document.getElementById("medicinePhoto");
    const scanMedicineBtn=document.getElementById("scanMedicineBtn");
    const medicinePreview=document.getElementById("medicinePreview");
    scanMedicineBtn.addEventListener("click",function(){
        medicinePhoto.click();
    });
    medicinePhoto.addEventListener("change",function(){            //for upload a medicine pic
        if(medicinePhoto.files.length>0){
            const photo=medicinePhoto.files[0];
            console.log("Selected photo:",photo.name);
            medicinePreview.src=URL.createObjectURL(photo);
            medicinePreview.style.display="block";
            readMedicineText(photo);
        }
    });

    const ocrStatus=document.getElementById("ocrStatus");
    const ocrResult=document.getElementById("ocrResult");

async function showMedicineUses(ocrText) {

    console.log("Medicine AI function started");
    console.log("OCR text sent to AI:", ocrText);

    ocrResult.textContent =
        "💚 Sehat Sathi AI is analyzing the medicine...";

    ocrStatus.textContent =
        "Connecting to Medicine AI...";

    try {

        const response = await fetch(
            "https://ai-project-sehat-sathi.onrender.com/api/medicine",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    text: ocrText
                })
            }
        );

        const data = await response.json();

        console.log("Medicine API status:", response.status);
        console.log("Medicine AI response:", data);

        if (!response.ok) {
            throw new Error(
                data.error || "Medicine AI request failed"
            );
        }

        if (!data.reply) {
            throw new Error("AI response is empty");
        }

        // Show AI answer
        ocrResult.textContent = data.reply;

        ocrStatus.textContent =
            "Medicine analysis completed!";

        console.log("Medicine uses displayed successfully");

    } catch (error) {

        console.error("Medicine AI Error:", error);

        ocrResult.textContent =
            "⚠️ " + error.message;

        ocrStatus.textContent =
            "Medicine AI analysis failed";
    }
}
async function readMedicineText(image) {

    ocrStatus.textContent =
        "Reading medicine label...";

    ocrResult.textContent = "";

    try {

        console.log("OCR started");

        const result = await Tesseract.recognize(
            image,
            "eng",
            {
                logger: info => console.log("OCR progress:", info)
            }
        );

        const ocrText = result.data.text.trim();

        console.log("Extracted medicine text:", ocrText);

        if (!ocrText) {

            ocrStatus.textContent =
                "No text found in image.";

            ocrResult.textContent =
                "Please upload a clearer medicine photo.";

            return;
        }

        ocrStatus.textContent =
            "Text extracted. Sending to Medicine AI...";

        // Important: wait for AI response
        await showMedicineUses(ocrText);

    } catch (error) {

        console.error("OCR Error:", error);

        ocrStatus.textContent =
            "Scanner failed.";

        ocrResult.textContent =
            "⚠️ " + error.message;
    }
}
const locationBtn=document.getElementById("locationBtn");
const doctorResults=document.getElementById("doctorResults");
const hospitalModal = document.getElementById("hospitalModal");
const districtName = document.getElementById("districtName");
const closeHospitalBtn = document.getElementById("closeHospitalBtn");
const hospitalResults= document.getElementById("hospitalResults");
let hospitalMapInstance=null;
let hospitalMarkersLayer=null;
closeHospitalBtn.addEventListener("click",function(){
hospitalModal.style.display="none";
});
function getProblemCategory(problem) {
    const text = (problem || "").toLowerCase();

    if (/आँख|आंख|नेत्र|eye|vision|aankh|ankh/.test(text)) {
        return "eye";
    }

    if (/त्वचा|खुजली|खाज|skin|rash|itch|khujli/.test(text)) {
        return "skin";
    }

    if (/दाँत|दांत|दंत|daat|daant|dant|tooth|teeth|dental|dentist/.test(text)) {
        return "dental";
    }
    return "general";
}

// अस्पताल को यूज़र की समस्या के अनुसार प्राथमिकता देना
function getHospitalPriority(place, category) {
    const tags = place.tags || {};

    const amenity = (tags.amenity || "").toLowerCase();
    const healthcare = (tags.healthcare || "").toLowerCase();

    const speciality = (
        tags["healthcare:speciality"] ||
        tags["healthcare:specialty"] ||
        tags.speciality ||
        ""
    ).toLowerCase();

    if (category === "dental") {
        if (
            amenity === "dentist" ||
            healthcare === "dentist" ||
            /dentistry|dental|orthodontics|endodontics|periodontics|stomatology|implantology|dental_oral_maxillo_facial_surgery/.test(speciality)
        ) {
            return 0;
        }
    }

    if (category === "eye") {
        if (
            healthcare === "optometrist" ||
            amenity === "optometrist" ||
            /ophthalmology|ophthalmologist|optometry|optometrist/.test(speciality)
        ) {
            return 0;
        }
    }

    if (category === "skin") {
        if (
            healthcare === "dermatologist" ||
            /dermatology|dermatologist/.test(speciality)
        ) {
            return 0;
        }
    }

    // सामान्य अस्पताल और क्लीनिक भी लिस्ट में रहेंगे
    if (
        /hospital|clinic|doctors|doctor|health_post|health_centre|centre/.test(
            amenity + " " + healthcare
        )
    ) {
        return 1;
    }

    return 2;
}
function initializeHospitalMap(latitude, longitude) {

    const mapElement = document.getElementById("hospitalMap");

    if (!mapElement || typeof L === "undefined") {
        console.log("Map library is not loaded.");
        return;
    }

    if (!hospitalMapInstance) {

        hospitalMapInstance = L.map("hospitalMap").setView(
            [latitude, longitude],
            16
        );
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution:"&copy; OpenStreetMap contributors,Tiles style by Humanitarian OpenStreetMap Team",
                subdomains:"abc",
                maxZoom:19
            }
        ).addTo(hospitalMapInstance);
    
        hospitalMarkersLayer = L.layerGroup().addTo(
            hospitalMapInstance
        );

    } else {
        hospitalMapInstance.setView([latitude, longitude], 12);
    }

    setTimeout(function() {
        hospitalMapInstance.invalidateSize();
    }, 300);
}
async function loadHospitals(latitude, longitude) {
    hospitalResults.textContent = "Searching hospitals and clinics...";
    initializeHospitalMap(latitude,longitude);

    const query = `
        [out:json][timeout:60];

        is_in(${latitude},${longitude})->.areas;

        area.areas["boundary"="administrative"]["admin_level"="5"]->.district;
        (
    nwr["amenity"~"^(hospital|clinic|doctors|health_post|dentist)$"](area.district);

    nwr["healthcare"~"^(hospital|clinic|doctor|centre|health_centre|health_post|dentist|optometrist)$"](area.district);
);
        out center tags;
    `;

    try {
        const response = await fetch(
            "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: "data=" + encodeURIComponent(query)
            }
        );

        if (!response.ok) {
            throw new Error("Hospital data request failed");
        }

        const data = await response.json();

        hospitalResults.innerHTML = "";

        if (!data.elements || data.elements.length === 0) {
            hospitalResults.textContent =
                "No mapped hospitals or clinics found in this district.";
            return;
        }
        // Clear old hospital markers
if (hospitalMarkersLayer){
    hospitalMarkersLayer.clearLayers();
}
const mapBounds = [];

data.elements.forEach(function(place) {

    const latitude = place.lat || place.center?.lat;
    const longitude = place.lon || place.center?.lon;

    if (latitude == null || longitude == null) {
        return;
    }

    const marker = L.marker([latitude, longitude]);

    const popupContent = document.createElement("div");

    const hospitalName = document.createElement("strong");

    hospitalName.textContent =
        place.tags?.name || "Name not listed";

    popupContent.appendChild(hospitalName);

    marker.bindPopup(popupContent);

    hospitalMarkersLayer.addLayer(marker);

    mapBounds.push([latitude, longitude]);

});

if (mapBounds.length > 0) {
    hospitalMapInstance.fitBounds(mapBounds, {
        padding: [25, 25],
        maxZoom: 17
    });
}
        
        const category=getProblemCategory(window.userHealthProblem);
        console.log(" User problem:", window.userHealthProblem);   
        console.log ("Search category:",category) ;  //this  line is added.
        data.elements.sort(function(a,b) {
            const priorityA=getHospitalPriority(a,category);
            const priorityB=getHospitalPriority(b,category);
            return priorityA-priorityB;
        });
            data.elements.forEach(function(place){
            const tags = place.tags || {};

            const card = document.createElement("div");
            card.className = "hospital-result-card";

            const name = document.createElement("h4");
            name.textContent =
                tags.name || tags["name:en"] || "Name not listed";

            const type = document.createElement("p");
            type.textContent =
                "Type: " + (tags.amenity || tags.healthcare || "Healthcare facility");

            const ownership = document.createElement("p");
            ownership.textContent =
                "Ownership: " + (tags.ownership || "Not available in Data");

            card.appendChild(name);
            card.appendChild(type);
            card.appendChild(ownership);

            const phoneNumber = tags.phone || tags["contact:phone"];

            if (phoneNumber) {
                const phone = document.createElement("p");
                phone.textContent = "Phone: " + phoneNumber;
                card.appendChild(phone);
            }

            hospitalResults.appendChild(card);
        });

        const attribution = document.createElement("p");
        attribution.textContent = "Map data © OpenStreetMap contributors";
        hospitalResults.appendChild(attribution);

    } catch (error) {
        hospitalResults.textContent =
            "Unable to load hospital data. Please try again.";
        console.log("Hospital search error:", error);
    }
}
locationBtn.addEventListener("click", function(){
     if(navigator.geolocation){
        doctorResults.textContent="Getting your location....";
        navigator.geolocation.getCurrentPosition( async function(position){
            const latitude=position.coords.latitude;
            const longitude=position.coords.longitude;
            console.log("User latitude:",latitude);
            console.log("User longitude:",longitude);
            try {
    const response = await fetch(
       `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${latitude}&lon=${longitude}&zoom=10`
    );

    const data = await response.json();

    if (!data.address) {
        doctorResults.textContent = "District information not found.";
        return;
    }

    const address = data.address;

    const district =
        address.state_district ||
        address.county ||
        address.district ||
        address.city_district;

    if (district) {
        doctorResults.textContent = "Your District: " + district;

        console.log("District:", district);
        districtName.textContent=district;
        hospitalModal.style.display="flex";
        loadHospitals(latitude, longitude);
    } else {
        doctorResults.textContent = "District information not found.";
    }

} catch (error) {
    doctorResults.textContent = "Unable to find your district.";
    console.log(error);
}
        },
        function(error){
            doctorResults.textContent="Unable to get location. Please allow location access.";
        }
    );
} else{
    doctorResults.textContent="Location is not supported by this browser.";
}
});
async function sendHealthProblem(problem) {

    const answerBox = document.getElementById("typedText");

    answerBox.textContent =
        "💚 Sehat Sathi AI jawab taiyar kar rahi hai...";

    try {

        const response = await fetch(
            "https://ai-project-sehat-sathi.onrender.com/api/health",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    problem: problem
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "API Error");
        }

        answerBox.textContent = data.reply;
        console.log("Backend response:",data);

    } catch (error) {

        console.error(error);

        answerBox.textContent =
            "Backend connection error 💔";
    }
}
