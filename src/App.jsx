import { useState, useEffect } from "react";
import "./App.css";

function App() {
  const [city, setCity] = useState("Delhi");
  const [weather, setWeather] = useState(null);
  const [error, setError] = useState("");
  
  const apiKey = "b6f232a6dc83256ab8b6ead4ff37dc02";

  // Functional logic to fetch weather data with async/await
  const fetchWeather = async (cityName) => {
    // Check if input is empty
    if (!cityName || !cityName.trim()) {
      setError("Enter city");
      setWeather(null);
      return;
    }

    // Reset error state
    setError("");

    try {
      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?q=${cityName}&units=metric&appid=${apiKey}`
      );

      if (!response.ok) {
        if (response.status === 404) {
          setError("City not found");
        } else {
          setError("Something went wrong");
        }
        setWeather(null);
        return;
      }

      const data = await response.json();
      
      setWeather({
        name: data.name,
        temp: Math.round(data.main.temp),
        condition: data.weather[0].description,
        icon: data.weather[0].icon 
          ? `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png` 
          : ""
      });
    } catch (err) {
      // Network failure catch
      setError("Something went wrong");
      setWeather(null);
    }
  };

  // 1. Auto Fetch: On page load, fetch weather for "Delhi"
  useEffect(() => {
    fetchWeather("Delhi");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = () => {
    fetchWeather(city);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      fetchWeather(city);
    }
  };

  return (
    <div className="weather-card">
      <h1>Weather App</h1>
      
      <div className="searchbox">
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          onKeyDown={handleKeyPress}
          placeholder="Enter city..."
        />
        <button onClick={handleSearch}>
          Search
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}

      {weather && !error && (
        <div className="weather-result">
          <h2>{weather.name}</h2>
          {weather.icon && (
            <img
              src={weather.icon}
              alt="Weather Icon"
              className="weather-icon"
            />
          )}
          <div className="temp">{weather.temp}°C</div>
          <div className="condition">{weather.condition}</div>
        </div>
      )}
    </div>
  );
}

export default App;
