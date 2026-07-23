const API_URL = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1";

let cryptoData = [];
let favorites = [];
let showFavoritesOnly = false;

// DOM Element Selectors
const cryptoGrid = document.getElementById("cryptoGrid");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const watchlistToggleBtn = document.getElementById("watchlistToggleBtn");
const watchlistCount = document.getElementById("watchlistCount");
const lastUpdated = document.getElementById("lastUpdated");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeIcon = document.getElementById("themeIcon");

// Modal Elements
const coinModal = document.getElementById("coinModal");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalBody = document.getElementById("modalBody");

// --- THEME MANAGEMENT ---

function loadTheme() {
  const savedTheme = localStorage.getItem("crypto_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);
  themeIcon.textContent = savedTheme === "light" ? "🌙" : "☀️";
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
  const newTheme = currentTheme === "dark" ? "light" : "dark";

  document.documentElement.setAttribute("data-theme", newTheme);
  localStorage.setItem("crypto_theme", newTheme);
  themeIcon.textContent = newTheme === "light" ? "🌙" : "☀️";
}

// --- LOCAL STORAGE PERSISTENCE ---

function loadFavorites() {
  try {
    const storedFavorites = localStorage.getItem("crypto_favorites");
    if (storedFavorites) {
      favorites = JSON.parse(storedFavorites);
    }
  } catch (error) {
    console.error("Failed to load favorites from localStorage:", error);
    favorites = [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem("crypto_favorites", JSON.stringify(favorites));
  } catch (error) {
    console.error("Failed to save favorites to localStorage:", error);
  }
}

// --- UI HELPER FUNCTIONS ---

function showLoading() {
  if (cryptoData.length === 0) {
    cryptoGrid.innerHTML = `
      <div class="loader-container">
        <div class="spinner"></div>
        <p>Fetching live market data...</p>
      </div>
    `;
  }
}

function showError(message) {
  if (cryptoData.length === 0) {
    cryptoGrid.innerHTML = `
      <div class="loader-container" style="color: #f87171;">
        <p style="font-size: 1.2rem; font-weight: 600;">⚠️ Oops! Something went wrong.</p>
        <p style="color: var(--text-muted); font-size: 0.95rem;">${message}</p>
        <button onclick="fetchCryptoData()" style="padding: 0.5rem 1rem; margin-top: 0.5rem; background-color: var(--accent-blue); color: #0f172a; border: none; border-radius: 6px; font-weight: 600; cursor: pointer;">
          Try Again
        </button>
      </div>
    `;
  }
}

function updateWatchlistCounter() {
  watchlistCount.textContent = favorites.length;
}

function updateTimestamp() {
  const now = new Date();
  lastUpdated.textContent = `Last updated: ${now.toLocaleTimeString()}`;
}

// --- MODAL CONTROLLER ---

function openModal(coinId) {
  const coin = cryptoData.find(c => c.id === coinId);
  if (!coin) return;

  const isPositive = coin.price_change_percentage_24h >= 0;
  const changeSymbol = isPositive ? "+" : "";
  const changeColor = isPositive ? "#16a34a" : "#dc2626";

  modalBody.innerHTML = `
    <div class="modal-header">
      <img src="${coin.image}" alt="${coin.name}" />
      <div>
        <h2>${coin.name} <span class="symbol">(${coin.symbol})</span></h2>
        <span style="font-size: 0.9rem; color: var(--text-muted);">Rank #${coin.market_cap_rank || "N/A"}</span>
      </div>
    </div>
    
    <div class="stats-grid">
      <div class="stat-item">
        <span class="stat-label">Current Price</span>
        <span class="stat-value">$${coin.current_price ? coin.current_price.toLocaleString() : "N/A"}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">24h Change</span>
        <span class="stat-value" style="color: ${changeColor};">
          ${changeSymbol}${coin.price_change_percentage_24h ? coin.price_change_percentage_24h.toFixed(2) : "0.00"}%
        </span>
      </div>
      <div class="stat-item">
        <span class="stat-label">24h High</span>
        <span class="stat-value">$${coin.high_24h ? coin.high_24h.toLocaleString() : "N/A"}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">24h Low</span>
        <span class="stat-value">$${coin.low_24h ? coin.low_24h.toLocaleString() : "N/A"}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Market Cap</span>
        <span class="stat-value">$${coin.market_cap ? coin.market_cap.toLocaleString() : "N/A"}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Total Volume</span>
        <span class="stat-value">$${coin.total_volume ? coin.total_volume.toLocaleString() : "N/A"}</span>
      </div>
      <div class="stat-item" style="grid-column: 1 / -1;">
        <span class="stat-label">All-Time High (ATH)</span>
        <span class="stat-value">$${coin.ath ? coin.ath.toLocaleString() : "N/A"}</span>
      </div>
    </div>
  `;

  coinModal.classList.remove("hidden");
  coinModal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  coinModal.classList.add("hidden");
  coinModal.setAttribute("aria-hidden", "true");
}

// --- API FETCH & RENDER ---

async function fetchCryptoData() {
  showLoading();

  try {
    const response = await fetch(API_URL);

    if (response.status === 429) {
      throw new Error("API rate limit reached. Please wait a minute before refreshing.");
    }

    if (!response.ok) {
      throw new Error(`HTTP Error Status: ${response.status}`);
    }

    const data = await response.json();
    cryptoData = data;

    updateTimestamp();
    updateDashboard();

  } catch (error) {
    console.error("Fetch Error:", error);
    showError(error.message || "Network error. Please check your connection.");
  }
}

function renderCards(coins) {
  cryptoGrid.innerHTML = "";

  if (coins.length === 0) {
    const emptyMessage = showFavoritesOnly && favorites.length === 0
      ? "You haven't added any coins to your watchlist yet. Click the ☆ star icon on any card to add it!"
      : "No cryptocurrencies found matching your criteria.";

    cryptoGrid.innerHTML = `
      <p style="color: var(--text-muted); text-align: center; grid-column: 1/-1; padding: 2rem;">
        ${emptyMessage}
      </p>
    `;
    return;
  }

  coins.forEach(coin => {
    const isPositive = coin.price_change_percentage_24h >= 0;
    const badgeClass = isPositive ? "positive" : "negative";
    const changeSymbol = isPositive ? "+" : "";

    const isFavorited = favorites.includes(coin.id);
    const starIcon = isFavorited ? "★" : "☆";
    const starClass = isFavorited ? "star-btn active" : "star-btn";

    const card = document.createElement("div");
    card.classList.add("card");
    card.setAttribute("data-id", coin.id);
    card.style.cursor = "pointer";

    card.innerHTML = `
      <button class="${starClass}" data-id="${coin.id}" aria-label="Favorite ${coin.name}">
        ${starIcon}
      </button>
      <div class="card-header">
        <img src="${coin.image}" alt="${coin.name}" loading="lazy" />
        <div>
          <h3>${coin.name}</h3>
          <span class="symbol">${coin.symbol}</span>
        </div>
      </div>
      <div class="card-body">
        <p class="price">$${coin.current_price ? coin.current_price.toLocaleString() : "N/A"}</p>
        <span class="badge ${badgeClass}">
          ${changeSymbol}${coin.price_change_percentage_24h ? coin.price_change_percentage_24h.toFixed(2) : "0.00"}%
        </span>
      </div>
    `;

    cryptoGrid.appendChild(card);
  });
}

function toggleFavorite(coinId) {
  if (favorites.includes(coinId)) {
    favorites = favorites.filter(id => id !== coinId);
  } else {
    favorites.push(coinId);
  }

  saveFavorites();
  updateDashboard();
}

// --- DATA PROCESSING PIPELINE ---

function getProcessedCoins() {
  const searchTerm = searchInput.value.toLowerCase().trim();
  const sortOption = sortSelect.value;

  let processed = cryptoData.filter(coin => {
    const coinName = coin.name.toLowerCase();
    const coinSymbol = coin.symbol.toLowerCase();
    return coinName.includes(searchTerm) || coinSymbol.includes(searchTerm);
  });

  if (showFavoritesOnly) {
    processed = processed.filter(coin => favorites.includes(coin.id));
  }

  processed = [...processed];

  switch (sortOption) {
    case "price-high":
      processed.sort((a, b) => b.current_price - a.current_price);
      break;
    case "price-low":
      processed.sort((a, b) => a.current_price - b.current_price);
      break;
    case "gainers":
      processed.sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0));
      break;
    case "default":
    default:
      processed.sort((a, b) => a.market_cap_rank - b.market_cap_rank);
      break;
  }

  return processed;
}

function updateDashboard() {
  updateWatchlistCounter();
  const processedCoins = getProcessedCoins();
  renderCards(processedCoins);
}

// --- EVENT LISTENERS ---

cryptoGrid.addEventListener("click", (e) => {
  const starBtn = e.target.closest(".star-btn");
  if (starBtn) {
    const coinId = starBtn.getAttribute("data-id");
    toggleFavorite(coinId);
    return;
  }

  const card = e.target.closest(".card");
  if (card) {
    const coinId = card.getAttribute("data-id");
    openModal(coinId);
  }
});

watchlistToggleBtn.addEventListener("click", () => {
  showFavoritesOnly = !showFavoritesOnly;
  
  if (showFavoritesOnly) {
    watchlistToggleBtn.classList.add("active");
  } else {
    watchlistToggleBtn.classList.remove("active");
  }

  updateDashboard();
});

themeToggleBtn.addEventListener("click", toggleTheme);
searchInput.addEventListener("input", updateDashboard);
sortSelect.addEventListener("change", updateDashboard);

// Modal Close Handlers
closeModalBtn.addEventListener("click", closeModal);

coinModal.addEventListener("click", (e) => {
  if (e.target === coinModal) {
    closeModal();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !coinModal.classList.contains("hidden")) {
    closeModal();
  }
});

// --- INITIALIZATION ---
loadTheme();
loadFavorites();
fetchCryptoData();
setInterval(fetchCryptoData, 60000);