try {
        const theme = localStorage.getItem("theme");
        document.documentElement.classList.toggle("dark", theme === "dark" || ((!theme || theme === "system") && matchMedia("(prefers-color-scheme: dark)").matches));
      } catch { /* Use the default theme when storage is unavailable. */ }
