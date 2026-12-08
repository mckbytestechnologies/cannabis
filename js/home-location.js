(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const container = document.querySelector(".location-cards");

  if (!container || !window.AIQ) return;

  let locations = [];

  function getSelectedLocation() {
    try {
      return sessionStorage.getItem("selectedInfoLocation") || "";
    } catch (error) {
      return "";
    }
  }

  function selectLocation(location) {
  sessionStorage.setItem(
    "selectedInfoLocation",
    String(location.id)
  );

  const label = document.getElementById("locLabel");

  if (label) {
    label.textContent = location.name;
  }

  const url = new URL(
    "location.html",
    window.location.href
  );

  url.searchParams.set("location", location.id);

    window.location.assign(url.href);
    }

  function getAddress(location) {
    const address = location.address;

    if (typeof address === "string") {
      return address;
    }

    if (!address) return "Address unavailable";

    return [
      address.street,
      address.city,
      address.state,
      address.zip
    ].filter(Boolean).join(", ");
  }

  function renderLocations() {
    container.replaceChildren();

    const selected = getSelectedLocation();

    locations.forEach(function (location) {
      const card = document.createElement("div");
      card.className = "location-card";

      if (String(location.id) === selected) {
        card.classList.add("active");
      }

      const title = document.createElement("h4");
      title.textContent = location.name;

      const address = document.createElement("p");
      address.className = "store-status";
      address.textContent = getAddress(location);

      const status = document.createElement("p");
      status.className = "store-rating";

      status.textContent =
        location.isOpen === true
          ? "Open now"
          : location.isOpen === false
          ? "Closed"
          : "Hours unavailable";

      const button = document.createElement("button");
      button.type = "button";
      button.className = "store-shop";

      button.textContent =
        String(location.id) === selected
          ? "Selected"
          : "Select";

      button.addEventListener("click", function () {
        selectLocation(location);
      });

      card.append(title, address, status, button);
      container.appendChild(card);
    });
  }

  async function loadLocations() {
    container.textContent = "Loading locations...";

    try {
      const response = await AIQ.venues();
      const data = response.data;

      const records = Array.isArray(data)
        ? data
        : data?.data || data?.venues || [];

      if (!Array.isArray(records)) {
        throw new Error("Invalid location response");
      }

      locations = records.map(function (item) {
        return {
          id: item.id || item._id,
          name: item.name,
          address: item.address,
          isOpen: item.isOpen
        };
      }).filter(function (item) {
        return item.id && item.name;
      });

      if (!locations.length) {
        container.textContent = "No locations available.";
        return;
      }

      const selected = locations.find(function (item) {
        return String(item.id) === getSelectedLocation();
      });

      if (selected && $("locLabel")) {
        $("locLabel").textContent = selected.name;
      }

      renderLocations();

    } catch (error) {
      console.error("[Location] Loading failed:", error);
      container.textContent = "Unable to load locations.";

      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.className = "store-shop";
      retry.onclick = loadLocations;

      container.appendChild(retry);
    }
  }

  loadLocations();

})();