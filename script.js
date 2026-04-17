const apiKey = "b6f232a6dc83256ab8b6ead4ff37dc02";

// UI Nodes
const glassCard = document.getElementById("glassCard");
const loader = document.getElementById("loader");
const weatherAlert = document.getElementById("weatherAlert");
const animLayer = document.getElementById("animLayer");

const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const micBtn = document.getElementById("micBtn");
const favBtn = document.getElementById("favBtn");
const errorMessage = document.getElementById("error-message");
const errorText = document.getElementById("error-text");
const weatherDisplay = document.getElementById("weather-display");

// Readouts Nodes
const cityNameEl = document.getElementById("cityName");
const tempValueEl = document.getElementById("tempValue");
const tempUnitEl = document.getElementById("tempUnit");
const conditionEl = document.getElementById("condition");
const weatherIconEl = document.getElementById("weatherIcon");
const dateTimeEl = document.getElementById("dateTime");

// Display Nodes
const feelsLikeEl = document.getElementById("feelsLike");
const humidityEl = document.getElementById("humidity");
const windSpeedEl = document.getElementById("windSpeed");
const windDirEl = document.getElementById("windDir");
const rainProbEl = document.getElementById("rainProb");
const aqiEl = document.getElementById("aqi");
const sunriseEl = document.getElementById("sunrise");
const sunsetEl = document.getElementById("sunset");
const forecastContainer = document.getElementById("forecastContainer");

// Settings Hook
const unitToggle = document.getElementById("unitToggle");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const citySuggestions = document.getElementById("citySuggestions");

let hourlyChartInstance = null;
let lastSearchedCity = null;
let lastGeoCoords = null; 

// Resilient LocalStorage Access (Prevents global thread crashes on strict deploys)
let favoriteCities = ["Surat", "London", "New York", "Tokyo"];
let isLightMode = false;

try {
    const savedFavs = localStorage.getItem('weatherFavs');
    if (savedFavs) {
        favoriteCities = JSON.parse(savedFavs);
    }
    isLightMode = localStorage.getItem('weatherTheme') === 'light';
} catch (e) {
    console.warn("Storage access restricted. Defaults will be used.");
}

// Fixed Lifecycle Hook: Compatible with Netlify Asset Optimization & Async Script Injections
function initApp() {
    // Un-hide display globally if a hidden class was accidentally persisted securely
    if (weatherDisplay) weatherDisplay.classList.remove("hidden");
    
    initClock();
    refreshDatalist();
    initVoiceSearch();
    applyStoredTheme();
    autoLocate();
}

// Bypasses the DOMContentLoaded miss that occurs when scripts are bundled synchronously by Netlify
if (document.readyState === 'loading') {
    document.addEventListener("DOMContentLoaded", initApp);
} else {
    initApp();
}


function initClock() {
    function updateClock() {
        const now = new Date();
        const options = { weekday: 'long', hour: 'numeric', minute: '2-digit', hour12: true };
        if (dateTimeEl) {
            dateTimeEl.textContent = now.toLocaleString('en-US', options);
        }
    }
    updateClock();
    setInterval(updateClock, 1000);
}

function autoLocate() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => fetchGeoWeather(pos.coords.latitude, pos.coords.longitude),
            () => fetchWeather("Surat")
        );
    } else {
        fetchWeather("Surat");
    }
}

// User Configs
if (locationBtn) locationBtn.addEventListener("click", autoLocate);
if (searchBtn) searchBtn.addEventListener("click", handleSearch);
if (cityInput) {
    cityInput.addEventListener("keypress", (e) => { if (e.key === "Enter") handleSearch(); });
}

if (unitToggle) {
    unitToggle.addEventListener("change", () => {
        if (lastSearchedCity) fetchWeather(lastSearchedCity);
        else if (lastGeoCoords) fetchGeoWeather(lastGeoCoords.lat, lastGeoCoords.lon);
    });
}

if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
        isLightMode = !isLightMode;
        try {
            localStorage.setItem('weatherTheme', isLightMode ? 'light' : 'dark');
        } catch (e) {
            console.warn("Unable to save theme context locally.");
        }
        applyStoredTheme();
        
        if (lastSearchedCity) fetchWeather(lastSearchedCity);
        else if (lastGeoCoords) fetchGeoWeather(lastGeoCoords.lat, lastGeoCoords.lon);
    });
}

function applyStoredTheme() {
    if (isLightMode) {
        document.body.classList.add("light-mode");
        if (themeToggleBtn) themeToggleBtn.textContent = "☀️";
    } else {
        document.body.classList.remove("light-mode");
        if (themeToggleBtn) themeToggleBtn.textContent = "🌙";
    }
}

// LocalStorage Logic
function refreshDatalist() {
    if (!citySuggestions) return;
    citySuggestions.innerHTML = "";
    favoriteCities.forEach(city => {
        const option = document.createElement("option");
        option.value = city;
        citySuggestions.appendChild(option);
    });
}

if (favBtn && cityNameEl) {
    favBtn.addEventListener("click", () => {
        const activeCity = cityNameEl.textContent;
        if (activeCity === "--") return;

        if (favoriteCities.includes(activeCity)) {
            favoriteCities = favoriteCities.filter(c => c !== activeCity);
            favBtn.classList.remove("active");
        } else {
            favoriteCities.push(activeCity);
            favBtn.classList.add("active");
        }
        
        try {
            localStorage.setItem('weatherFavs', JSON.stringify(favoriteCities));
        } catch (e) {
            console.warn("Unable to save favorite city locally.");
        }
        refreshDatalist();
    });
}

// Audio Logic (Speech Recognition)
function initVoiceSearch() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition && micBtn) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false; 
        
        micBtn.addEventListener("click", () => {
            micBtn.classList.add("listening");
            recognition.start();
        });
        
        recognition.onresult = (event) => {
            micBtn.classList.remove("listening");
            const transcript = event.results[0][0].transcript;
            if(cityInput) cityInput.value = transcript.replace(/[.,]/g,""); 
            handleSearch();
        };
        
        recognition.onerror = () => micBtn.classList.remove("listening");
        recognition.onend = () => micBtn.classList.remove("listening");
    } else if (micBtn) {
        micBtn.style.display = "none";
    }
}

function handleSearch() {
    if (!cityInput) return;
    const city = cityInput.value.trim();
    if (!city) {
        showError("Enter a city name");
        return;
    }
    fetchWeather(city);
}

function getUnitsData() {
    const isImperial = unitToggle ? unitToggle.checked : false; 
    return {
        unitParam: isImperial ? 'imperial' : 'metric',
        tempSymbol: isImperial ? '°F' : '°C',
        speedExt: isImperial ? 'mph' : 'm/s'
    };
}

// Data Load Pipes
function showLoader() {
    hideError();
    if (weatherAlert) weatherAlert.classList.add("hidden");
    if (glassCard) glassCard.classList.add("loading");
    if (loader) loader.classList.remove("hidden");
}

function hideLoader() {
    if (glassCard) glassCard.classList.remove("loading");
    if (loader) loader.classList.add("hidden");
}

async function fetchWeather(city) {
    lastSearchedCity = city; lastGeoCoords = null; 
    const unitsData = getUnitsData();
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&units=${unitsData.unitParam}&appid=${apiKey}`;
    executePipeline(currentUrl, unitsData);
}

async function fetchGeoWeather(lat, lon) {
    lastGeoCoords = { lat, lon }; lastSearchedCity = null;
    const unitsData = getUnitsData();
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${unitsData.unitParam}&appid=${apiKey}`;
    executePipeline(currentUrl, unitsData);
}

async function executePipeline(currentUrl, unitsData) {
    showLoader();

    try {
        const currentRes = await fetch(currentUrl);

        if (!currentRes.ok) {
            hideLoader();
            if (currentRes.status === 404) showError("City not found");
            else showError("Something went wrong");
            return;
        }
        const currentData = await currentRes.json();
        const lat = currentData.coord.lat;
        const lon = currentData.coord.lon;
        
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${unitsData.unitParam}&appid=${apiKey}`;
        const aqiUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`;

        // Ensure cross APIs are dynamically executed
        const [forecastRes, aqiRes] = await Promise.all([fetch(forecastUrl), fetch(aqiUrl)]);

        let forecastList = [];
        if (forecastRes.ok) {
            const forecastData = await forecastRes.json();
            forecastList = forecastData.list;
            
            renderChart(forecastList, forecastData.city.timezone);
            renderWeeklyForecast(forecastList);
            
            const pop = forecastList[0]?.pop || 0;
            if (rainProbEl) rainProbEl.textContent = `${Math.round(pop * 100)}%`;
            evalAlerts(currentData.main.temp, unitsData, pop); 
        }

        if (aqiRes.ok) {
            const aqiData = await aqiRes.json();
            const aqiIndex = aqiData.list[0].main.aqi;
            const labels = ["Good", "Fair", "Moderate", "Poor", "Very Poor"];
            if (aqiEl) aqiEl.textContent = labels[aqiIndex - 1] || "Unknown";
        }

        // Apply Native bindings safely bridging components
        updateCurrentUI(currentData, unitsData);
        dynamicallyInjectTheme(currentData);
        hideLoader();

    } catch (error) {
        console.error("Pipeline failure:", error);
        hideLoader();
        showError("Network Error. Check internet.");
    }
}

// Smart Alerts
function evalAlerts(currentTemp, unitsData, rainPop) {
    if(!weatherAlert) return;
    
    const isHeatDanger = (unitsData.unitParam === 'metric' && currentTemp >= 35) || (unitsData.unitParam === 'imperial' && currentTemp >= 95);
    const isRainDanger = rainPop > 0.8;
    
    if (isHeatDanger) {
        weatherAlert.textContent = "🔥 Extreme Heat Warning in this area.";
        weatherAlert.classList.remove("hidden");
    } else if (isRainDanger) {
        weatherAlert.textContent = "🌧️ Heavy Rain Alert: Grab an umbrella!";
        weatherAlert.classList.remove("hidden");
    } else {
        weatherAlert.classList.add("hidden");
    }
}

// Animated Particles Routing
function dynamicallyInjectTheme(currentData) {
    const rawCond = currentData.weather[0].main.toLowerCase();
    const currentTime = Date.now() / 1000; 
    const isNight = (currentTime > currentData.sys.sunset || currentTime < currentData.sys.sunrise);
    const timePhase = isNight ? 'night' : 'day';

    const bodyEl = document.body;
    bodyEl.className = isLightMode ? 'light-mode' : ''; 
    
    if (rawCond.includes('rain') || rawCond.includes('drizzle') || rawCond.includes('thunder')) {
        bodyEl.classList.add(`bg-${timePhase}-rain`);
        if (animLayer) animLayer.className = 'anim-layer anim-rain'; 
    } else if (rawCond.includes('clear')) {
        bodyEl.classList.add(`bg-${timePhase}-clear`);
        if (animLayer) animLayer.className = 'anim-layer anim-clear'; 
    } else if (rawCond.includes('cloud')) {
        bodyEl.classList.add(`bg-${timePhase}-clouds`);
        if (animLayer) animLayer.className = 'anim-layer anim-clouds'; 
    } else {
        bodyEl.classList.add(`bg-${timePhase}-clear`);
        if (animLayer) animLayer.className = 'anim-layer'; 
    }
}

function getCardinalDirection(angle) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(angle / 45) % 8];
}

function formatTime(unixTime, offset) {
    const d = new Date((unixTime + offset) * 1000);
    let h = d.getUTCHours();
    const m = d.getUTCMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; h = h ? h : 12;
    return `${h}:${m} ${ampm}`;
}

// Core Value Updates resolving directly parsing valid DOM nodes explicitly resolving UI elements
function updateCurrentUI(data, unitsData) {
    if (cityNameEl) cityNameEl.textContent = data.name;
    if (tempValueEl) tempValueEl.textContent = Math.round(data.main.temp);
    if (tempUnitEl) tempUnitEl.textContent = unitsData.tempSymbol;
    if (conditionEl) conditionEl.textContent = data.weather[0].description;
    
    if (feelsLikeEl) feelsLikeEl.textContent = `${Math.round(data.main.feels_like)}${unitsData.tempSymbol}`;
    if (humidityEl) humidityEl.textContent = `${data.main.humidity}%`;
    if (windSpeedEl) windSpeedEl.textContent = `${data.wind.speed} ${unitsData.speedExt}`;
    if (windDirEl) windDirEl.textContent = getCardinalDirection(data.wind.deg || 0);

    if (sunriseEl) sunriseEl.textContent = formatTime(data.sys.sunrise, data.timezone);
    if (sunsetEl) sunsetEl.textContent = formatTime(data.sys.sunset, data.timezone);
    
    if (weatherIconEl && data.weather && data.weather[0] && data.weather[0].icon) {
        weatherIconEl.src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
        weatherIconEl.classList.remove("hidden");
    }
    
    if (favBtn) {
        if (favoriteCities.includes(data.name)) favBtn.classList.add("active");
        else favBtn.classList.remove("active");
    }
    
    // Fallback: Remove 'hidden' class from result block if explicitly cached on Netlify deploy rendering cycles
    if (weatherDisplay) weatherDisplay.classList.remove("hidden");
}

function renderChart(forecastList, timezoneOffset) {
    const chartNode = document.getElementById('tempChart');
    if(!chartNode) return;
    
    const ctx = chartNode.getContext('2d');
    const next24h = forecastList.slice(0, 8);
    
    const labels = next24h.map(item => {
        const utcDate = new Date(item.dt * 1000);
        const localDate = new Date(utcDate.getTime() + (timezoneOffset * 1000));
        let hours = localDate.getUTCHours();
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12; hours = hours ? hours : 12; 
        return `${hours}${ampm}`;
    });
    
    const temps = next24h.map(item => Math.round(item.main.temp));

    if (hourlyChartInstance) hourlyChartInstance.destroy();

    let gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, 'rgba(250, 204, 21, 0.4)'); 
    gradient.addColorStop(1, 'rgba(250, 204, 21, 0)');

    const chartTextColor = isLightMode ? '#475569' : '#cbd5e1';

    hourlyChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Temperature',
                data: temps,
                borderColor: '#facc15',
                borderWidth: 3,
                backgroundColor: gradient,
                fill: true,
                tension: 0.45, 
                pointBackgroundColor: '#facc15',
                pointRadius: 0,
                pointHoverRadius: 6,
                pointBorderWidth: 0,
                pointHitRadius: 20
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.8)',
                    titleFont: { family: 'Outfit', size: 13 },
                    bodyFont: { family: 'Outfit', size: 14, weight: 'bold' },
                    padding: 10, displayColors: false,
                    callbacks: { label: function(context) { return `${context.raw}°`; } }
                }
            },
            scales: {
                x: {
                    grid: { display: false, drawBorder: false },
                    ticks: { color: chartTextColor, font: { family: 'Outfit', size: 12 }, maxRotation: 0 }
                },
                y: {
                    grid: { display: false, drawBorder: false },
                    ticks: { display: false }, 
                    min: Math.min(...temps) - 2, 
                    max: Math.max(...temps) + 2
                }
            },
            interaction: { mode: 'nearest', intersect: false }
        }
    });
}

function renderWeeklyForecast(forecastList) {
    if(!forecastContainer) return;
    
    forecastContainer.innerHTML = ""; 
    const dailyData = {};

    forecastList.forEach(item => {
        const dateStr = item.dt_txt.split(" ")[0]; 
        if (!dailyData[dateStr]) {
            dailyData[dateStr] = { dt: item.dt, temp_min: item.main.temp_min, temp_max: item.main.temp_max, icon: item.weather[0].icon };
        } else {
            dailyData[dateStr].temp_min = Math.min(dailyData[dateStr].temp_min, item.main.temp_min);
            dailyData[dateStr].temp_max = Math.max(dailyData[dateStr].temp_max, item.main.temp_max);
            if (item.dt_txt.includes("12:00:00")) dailyData[dateStr].icon = item.weather[0].icon;
        }
    });

    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    
    Object.values(dailyData).forEach((dayData, index) => {
        const dateObj = new Date(dayData.dt * 1000);
        const label = index === 0 ? "Today" : days[dateObj.getDay()];

        const card = document.createElement("div");
        card.classList.add("forecast-card");
        
        card.innerHTML = `
            <span class="forecast-day">${label}</span>
            <img class="forecast-icon" src="https://openweathermap.org/img/wn/${dayData.icon}.png" alt="icon">
            <div class="forecast-temp">
                <span class="max">${Math.round(dayData.temp_max)}°</span>
                <span class="min">${Math.round(dayData.temp_min)}°</span>
            </div>
        `;
        forecastContainer.appendChild(card);
    });
}

function showError(message) {
    if(errorText) errorText.textContent = message;
    if(errorMessage) errorMessage.classList.remove("hidden");
}
function hideError() {
    if(errorMessage) errorMessage.classList.add("hidden");
}
