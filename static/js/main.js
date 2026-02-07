document.addEventListener("DOMContentLoaded", () => {
    // Elementos principales
    const form = document.getElementById("prompt-form");
    const promptInput = document.getElementById("prompt");
    const statusBox = document.getElementById("status");
    let iframe = document.getElementById("preview-frame");
    const generateBtn = document.getElementById("generate-btn");
    
    // Elementos de parámetros de diseño
    const primaryColorInput = document.getElementById("primary-color");
    const secondaryColorInput = document.getElementById("secondary-color");
    const backgroundColorInput = document.getElementById("background-color");
    const themeSelect = document.getElementById("theme-select");
    const fontSelect = document.getElementById("font-family");
    const themeButtons = document.querySelectorAll(".theme-btn");
    
    // Variables de estado
    let currentPrompt = "";
    let navigationHistory = [];
    let currentPageIndex = -1;
    let isIframeReady = false;
    let currentIframe = iframe; // Mantener referencia actual

    // ==================== FUNCIONES AUXILIARES ====================
    
    function setStatus(message, type = "info") {
        statusBox.textContent = message || "";
        statusBox.className = "status " + type;
        
        // Auto-ocultar mensajes de éxito después de 5 segundos
        if (type === "success") {
            setTimeout(() => {
                if (statusBox.className.includes("success")) {
                    setStatus("");
                }
            }, 5000);
        }
    }

    function setLoading(isLoading) {
        if (isLoading) {
            generateBtn.disabled = true;
            generateBtn.textContent = "🔄 Generando...";
            generateBtn.style.opacity = "0.7";
        } else {
            generateBtn.disabled = false;
            generateBtn.textContent = "🎨 Generar página";
            generateBtn.style.opacity = "1";
        }
    }
    
    // ==================== MANEJO DE PARÁMETROS DE DISEÑO ====================
    
    // Actualizar vistas previas de colores
    function updateColorPreviews() {
        const primaryPreview = document.getElementById("primary-preview");
        const secondaryPreview = document.getElementById("secondary-preview");
        const backgroundPreview = document.getElementById("background-preview");
        
        if (primaryPreview) primaryPreview.style.backgroundColor = primaryColorInput.value;
        if (secondaryPreview) secondaryPreview.style.backgroundColor = secondaryColorInput.value;
        if (backgroundPreview) backgroundPreview.style.backgroundColor = backgroundColorInput.value;
    }
    
    // Inicializar eventos de parámetros
    if (primaryColorInput) primaryColorInput.addEventListener("input", updateColorPreviews);
    if (secondaryColorInput) secondaryColorInput.addEventListener("input", updateColorPreviews);
    if (backgroundColorInput) backgroundColorInput.addEventListener("input", updateColorPreviews);
    
    // Botones de tema rápido
    if (themeButtons.length > 0) {
        themeButtons.forEach(btn => {
            btn.addEventListener("click", function() {
                themeButtons.forEach(b => b.classList.remove("active"));
                this.classList.add("active");
                
                // Aplicar colores según el tema
                applyThemeColors(this.dataset.theme);
            });
        });
    }
    
    function applyThemeColors(theme) {
        const themes = {
            "oscuro": { primary: "#1e293b", secondary: "#0f172a", background: "#0f172a" },
            "minimalista": { primary: "#374151", secondary: "#9ca3af", background: "#ffffff" },
            "colorido": { primary: "#3b82f6", secondary: "#8b5cf6", background: "#f0f9ff" },
            "elegante": { primary: "#7c3aed", secondary: "#db2777", background: "#fdf4ff" },
            "futurista": { primary: "#06b6d4", secondary: "#8b5cf6", background: "#0f172a" },
            "naturaleza": { primary: "#059669", secondary: "#10b981", background: "#f0fdf4" }
        };
        
        if (themes[theme]) {
            primaryColorInput.value = themes[theme].primary;
            secondaryColorInput.value = themes[theme].secondary;
            backgroundColorInput.value = themes[theme].background;
            updateColorPreviews();
        }
    }
    
    // Mejorar prompt con parámetros seleccionados
    function enhancePromptWithParams(basePrompt) {
        let enhanced = basePrompt;
        
        // Añadir colores si son diferentes a los predeterminados
        if (primaryColorInput.value !== "#2563eb") {
            enhanced += `\nColor primario: ${primaryColorInput.value}`;
        }
        if (secondaryColorInput.value !== "#7c3aed") {
            enhanced += `\nColor secundario: ${secondaryColorInput.value}`;
        }
        if (backgroundColorInput.value !== "#ffffff") {
            enhanced += `\nColor de fondo: ${backgroundColorInput.value}`;
        }
        
        // Añadir tema si está seleccionado
        if (themeSelect.value) {
            enhanced += `\nTema: ${themeSelect.value}`;
        }
        
        // Añadir tipografía si está seleccionada
        if (fontSelect.value) {
            enhanced += `\nTipografía principal: ${fontSelect.value}`;
        }
        
        // Añadir tema rápido si está activo
        const activeThemeBtn = document.querySelector(".theme-btn.active");
        if (activeThemeBtn) {
            enhanced += `\nEstilo: ${activeThemeBtn.dataset.theme}`;
        }
        
        return enhanced;
    }
    
    // ==================== GENERACIÓN DE PÁGINA PRINCIPAL ====================
    
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        currentPrompt = promptInput.value.trim();
        if (!currentPrompt) {
            setStatus("❌ Escribe un prompt primero.", "error");
            promptInput.focus();
            return;
        }
        
        // Añadir parámetros seleccionados al prompt
        const enhancedPrompt = enhancePromptWithParams(currentPrompt);
        
        setStatus("⏳ Procesando tu solicitud...", "info");
        setLoading(true);
        
        try {
            const response = await fetch("/generate", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({ prompt: enhancedPrompt })
            });
            
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error || `Error HTTP ${response.status}`);
            }
            
            const data = await response.json();
            const html = data.html || "<h1>No se ha recibido HTML</h1>";
            
            // Limpiar iframe primero
            currentIframe.srcdoc = "";
            
            // Pequeño delay para asegurar limpieza
            setTimeout(() => {
                // Actualizar iframe con nuevo contenido
                currentIframe.srcdoc = html;
                
                // Guardar en historial
                navigationHistory = [{
                    prompt: enhancedPrompt,
                    html: html,
                    title: extractPageTitle(html)
                }];
                currentPageIndex = 0;
                
                // Actualizar contexto
                document.getElementById("main-context").value = enhancedPrompt;
                
                // Configurar navegación después de cargar el contenido
                setupIframeNavigation();
                
                // Ocultar overlay después de 2 segundos
                setTimeout(() => {
                    showPreviewOverlay(false);
                }, 2000);
                
                setStatus("✅ Página generada correctamente.", "success");
                setLoading(false);
                
            }, 100);
            
        } catch (err) {
            console.error("Error en generación:", err);
            setStatus(`❌ Error: ${err.message}`, "error");
            setLoading(false);
        }
    });
    
    // ==================== NAVEGACIÓN EN IFRAME ====================
    
    function setupIframeNavigation() {
        console.log("Configurando navegación del iframe...");
        
        // Primero, limpiar event listeners anteriores
        const newIframe = currentIframe.cloneNode(true);
        currentIframe.parentNode.replaceChild(newIframe, currentIframe);
        currentIframe = newIframe; // Actualizar referencia
        window.currentIframe = currentIframe; // Para depuración
        
        // Configurar nuevo event listener para load
        currentIframe.addEventListener("load", handleIframeLoad);
        
        // Forzar reload para asegurar que se cargue
        if (currentIframe.srcdoc) {
            setTimeout(() => {
                try {
                    const iframeDoc = currentIframe.contentDocument || currentIframe.contentWindow.document;
                    if (iframeDoc && iframeDoc.readyState === 'complete') {
                        handleIframeLoad.call(currentIframe);
                    }
                } catch (e) {
                    console.log("Esperando a que el iframe cargue completamente...");
                }
            }, 500);
        }
    }
    
    function handleIframeLoad() {
        console.log("Iframe cargado, configurando enlaces...");
        try {
            const currentIframeRef = this; // Usar referencia local
            const iframeDoc = currentIframeRef.contentDocument || currentIframeRef.contentWindow.document;
            if (!iframeDoc) {
                console.warn("No se pudo acceder al documento del iframe");
                return;
            }
            
            // Añadir estilos para enlaces
            const style = iframeDoc.createElement('style');
            style.textContent = `
                a {
                    cursor: pointer !important;
                    transition: all 0.2s ease !important;
                }
                a:hover {
                    opacity: 0.8 !important;
                    text-decoration: underline !important;
                }
                a.internal-link {
                    position: relative;
                }
                a.internal-link::after {
                    content: " ↗";
                    font-size: 0.8em;
                    opacity: 0.6;
                }
            `;
            iframeDoc.head.appendChild(style);
            
            // Manejar enlaces
            const links = iframeDoc.querySelectorAll("a");
            console.log(`Encontrados ${links.length} enlaces`);
            
            links.forEach(link => {
                const href = link.getAttribute("href") || "";
                
                // Determinar tipo de enlace
                const isAnchor = href.startsWith("#");
                const isExternal = href.startsWith("http://") || 
                                 href.startsWith("https://") || 
                                 href.startsWith("//");
                const isMailto = href.startsWith("mailto:");
                const isTel = href.startsWith("tel:");
                const isInternal = !isAnchor && !isExternal && !isMailto && !isTel && href !== "";
                
                // Marcar enlaces internos
                if (isInternal) {
                    link.classList.add("internal-link");
                    link.title = "Clic para generar nueva página";
                }
                
                // Añadir nuevo listener con referencia correcta
                link.addEventListener("click", (e) => handleIframeLinkClick(e, currentIframeRef));
            });
            
            // Manejar formularios
            const forms = iframeDoc.querySelectorAll("form");
            forms.forEach(form => {
                form.addEventListener("submit", handleFormSubmit);
            });
            
            // Mostrar overlay instructivo solo la primera vez
            if (navigationHistory.length === 1) {
                setTimeout(() => {
                    showPreviewOverlay(true);
                }, 1000);
            }
            
            isIframeReady = true;
            console.log("Navegación configurada correctamente");
            
        } catch (error) {
            console.warn("Error configurando navegación:", error);
        }
    }
    
    // Manejador de clics en enlaces del iframe - ahora con referencia al iframe
    async function handleIframeLinkClick(e, targetIframe) {
        e.preventDefault();
        e.stopPropagation();
        
        const link = e.currentTarget;
        const href = link.getAttribute("href") || "";
        const target = link.getAttribute("target");
        const linkText = link.textContent.trim() || link.innerText.trim() || "nueva página";
        
        console.log("Clic en enlace:", { href, linkText, target });
        
        // Determinar tipo de enlace
        const isAnchor = href.startsWith("#");
        const isExternal = href.startsWith("http://") || 
                          href.startsWith("https://") || 
                          href.startsWith("//");
        const isMailto = href.startsWith("mailto:");
        const isTel = href.startsWith("tel:");
        const isInternal = !isAnchor && !isExternal && !isMailto && !isTel && href !== "";
        
        if (isMailto || isTel) {
            window.location.href = href;
            return;
        }
        
        if (isExternal) {
            window.open(href, target || "_blank");
            return;
        }
        
        if (isAnchor) {
            try {
                // Usar la referencia del iframe pasada como parámetro
                const iframeDoc = targetIframe.contentDocument || targetIframe.contentWindow.document;
                if (!iframeDoc) {
                    console.warn("No se pudo acceder al documento del iframe para scroll");
                    return;
                }
                const anchorId = href.substring(1);
                const element = iframeDoc.getElementById(anchorId) || 
                              iframeDoc.querySelector(`[name="${anchorId}"]`);
                if (element) {
                    element.scrollIntoView({ behavior: "smooth" });
                } else {
                    console.warn(`No se encontró el elemento con id/name: ${anchorId}`);
                }
            } catch (error) {
                console.warn("No se pudo hacer scroll:", error);
            }
            return;
        }
        
        if (isInternal) {
            // ENLACE INTERNO - Generar nueva página
            await generateNewPageFromLink(linkText, href);
            return;
        }
        
        console.warn("Tipo de enlace no reconocido:", href);
    }
    
    // Función para generar nueva página desde un enlace
    async function generateNewPageFromLink(linkText, href) {
        console.log(`Generando nueva página para: "${linkText}" (${href})`);
        
        setStatus(`🔄 Generando "${linkText}"...`, "info");
        showPreviewOverlay(false);
        
        try {
            // Generar prompt para la nueva página
            const mainContext = document.getElementById("main-context").value || currentPrompt;
            const pagePrompt = generatePagePrompt(linkText, href, mainContext);
            
            console.log("Enviando prompt:", pagePrompt);
            
            const response = await fetch("/navigate", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({
                    url: href || "#",
                    action: "generate_new",
                    prompt: pagePrompt,
                    context: mainContext
                })
            });
            
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error || "Error en navegación");
            }
            
            const data = await response.json();
            
            if (data.html) {
                // Limpiar iframe primero
                currentIframe.srcdoc = "";
                
                setTimeout(() => {
                    currentIframe.srcdoc = data.html;
                    
                    // Agregar al historial
                    navigationHistory.push({
                        prompt: pagePrompt,
                        html: data.html,
                        title: linkText
                    });
                    currentPageIndex = navigationHistory.length - 1;
                    
                    setStatus(`✅ Página "${linkText}" generada`, "success");
                    
                    // Reconfigurar navegación
                    setTimeout(() => {
                        setupIframeNavigation();
                    }, 300);
                }, 100);
            }
        } catch (err) {
            console.error("Error en navegación:", err);
            setStatus(`❌ Error: ${err.message}`, "error");
        }
    }
    
    // Generar prompt para páginas específicas
    function generatePagePrompt(linkText, href, mainContext) {
        const pageName = linkText.toLowerCase();
        const baseContext = mainContext || "Sitio web temático";
        
        // Extraer nombre de la página del href si es posible
        let pageKey = pageName;
        if (href && href !== "#" && href !== "") {
            const pageFromHref = href.split("/").pop().split(".")[0];
            if (pageFromHref && pageFromHref !== "") {
                pageKey = pageFromHref.toLowerCase();
            }
        }
        
        console.log(`Generando prompt para: ${pageKey} (original: ${pageName})`);
        
        const pageTemplates = {
            "inicio": `Crear página principal (home page) para ${baseContext}. 
                Incluir hero section con título llamativo, menú de navegación completo, 
                secciones destacadas, testimonios y llamadas a la acción. 
                Mantener coherencia con el diseño establecido.`,
            
            "home": `Home page para ${baseContext}. 
                Diseño moderno y atractivo que refleje la identidad del sitio.
                Incluir elementos visuales destacados y navegación intuitiva.`,
            
            "about": `Crear página "Sobre Nosotros" para ${baseContext}. 
                Historia del proyecto, misión, visión, valores y equipo.
                Incluir fotos del equipo, logros y línea de tiempo.`,
            
            "nosotros": `Página "Sobre Nosotros" para ${baseContext}. 
                Explicar quiénes somos, nuestra historia y valores.
                Diseño personal y cercano con elementos visuales.`,
            
            "contact": `Contact page para ${baseContext}. 
                Professional contact form with fields for name, email, subject and message.
                Include company details, social media links and FAQ section.`,
            
            "contacto": `Página de contacto para ${baseContext}. 
                Formulario de contacto completo con validación, mapa de ubicación,
                información de contacto, redes sociales y horarios de atención.`,
            
            "services": `Services page para ${baseContext}. 
                Detailed list of services offered with descriptions, 
                pricing, benefits and case studies. Include clear calls to action.`,
            
            "servicios": `Página de servicios para ${baseContext}. 
                Listado detallado de servicios ofrecidos con descripciones, 
                precios, beneficios y casos de éxito. Incluir llamadas a la acción.`,
            
            "products": `Products page para ${baseContext}. 
                Product catalog with images, names, prices and descriptions.
                Include filters by category, price and sorting options.`,
            
            "productos": `Catálogo de productos para ${baseContext}. 
                Grid de productos con imágenes, nombres, precios y descripciones.
                Incluir filtros por categoría, precio y ordenamiento.`,
            
            "blog": `Blog section para ${baseContext}. 
                Listado de publicaciones con imágenes destacadas, fechas, autores y tags.
                Incluir sidebar con categorías, populares y newsletter.`,
            
            "galeria": `Galería visual para ${baseContext}. 
                Diseño tipo masonry o grid con imágenes responsive.
                Incluir categorías, zoom y descargas opcionales.`,
            
            "gallery": `Gallery page para ${baseContext}. 
                Image gallery with grid layout, lightbox functionality.
                Include categories, filters and image descriptions.`,
            
            "portfolio": `Portfolio page para ${baseContext}. 
                Showcase of work/projects with images, descriptions and links.
                Include filters by category and project details.`,
            
            "precios": `Página de precios y planes para ${baseContext}. 
                Tabla comparativa de planes/pricing con características y precios.
                Incluir testimonios de clientes y FAQ sobre precios.`,
            
            "testimonios": `Sección de testimonios para ${baseContext}. 
                Mostrar opiniones de clientes con fotos, nombres y valoraciones.
                Diseño atractivo con carrusel o grid de testimonios.`,
            
            "faq": `Preguntas frecuentes (FAQ) para ${baseContext}. 
                Acordeón o lista de preguntas y respuestas organizadas por categorías.
                Incluir buscador de preguntas y opción para contactar.`,
            
            "tutoriales": `Página de tutoriales para ${baseContext}. 
                Guías paso a paso, video tutorials y recursos de aprendizaje.
                Organizado por niveles de dificultad y categorías.`
        };
        
        // Buscar coincidencia exacta o parcial
        for (const [key, template] of Object.entries(pageTemplates)) {
            if (pageKey.includes(key) || key.includes(pageKey) || pageName.includes(key)) {
                console.log(`Usando template para: ${key}`);
                return template;
            }
        }
        
        // Template por defecto
        console.log(`Usando template por defecto para: ${pageName}`);
        return `Crear página de "${linkText}" para ${baseContext}. 
            El contenido debe estar alineado con la temática principal.
            Mantener diseño coherente, estructura clara y experiencia de usuario moderna.
            Incluir elementos relevantes para "${linkText}".`;
    }
    
    // Manejador de formularios en el iframe
    function handleFormSubmit(e) {
        e.preventDefault();
        const form = e.currentTarget;
        const formName = form.getAttribute("name") || "Formulario";
        const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
        
        // Mostrar feedback visual
        if (submitBtn) {
            const originalText = submitBtn.textContent || submitBtn.value;
            submitBtn.textContent = "✅ Enviando...";
            submitBtn.disabled = true;
            submitBtn.style.backgroundColor = "#10b981";
            submitBtn.style.color = "white";
            
            setTimeout(() => {
                submitBtn.textContent = "✅ Enviado";
                
                // Mostrar mensaje de éxito
                const successMsg = document.createElement("div");
                successMsg.style.cssText = `
                    background: #10b981;
                    color: white;
                    padding: 10px 15px;
                    border-radius: 8px;
                    margin-top: 10px;
                    text-align: center;
                    font-weight: bold;
                `;
                successMsg.textContent = `¡${formName} enviado correctamente!`;
                
                form.appendChild(successMsg);
                
                setTimeout(() => {
                    successMsg.remove();
                    submitBtn.textContent = originalText;
                    submitBtn.disabled = false;
                    submitBtn.style.backgroundColor = "";
                    submitBtn.style.color = "";
                }, 3000);
            }, 1000);
        }
    }
    
    // ==================== FUNCIONES DE VISUALIZACIÓN ====================
    
    function showPreviewOverlay(show = true) {
        const overlay = document.getElementById("preview-overlay");
        if (overlay) {
            if (show) {
                overlay.style.display = "flex";
                overlay.classList.add("nav-hint");
            } else {
                overlay.style.display = "none";
                overlay.classList.remove("nav-hint");
            }
        }
    }
    
    function extractPageTitle(html) {
        const titleMatch = html.match(/<title>(.*?)<\/title>/i) || 
                          html.match(/<h1[^>]*>(.*?)<\/h1>/i);
        return titleMatch ? titleMatch[1].replace(/<[^>]*>/g, '').trim() : "Página generada";
    }
    
    // ==================== BOTONES DE CONTROL ====================
    
    // Descargar como WebP
    const downloadImgBtn = document.getElementById("download-img");
    if (downloadImgBtn) {
        downloadImgBtn.addEventListener("click", async () => {
            if (!currentIframe.srcdoc || currentIframe.srcdoc === "about:blank") {
                alert("⚠️ Primero genera una página para descargar.");
                return;
            }
            
            setStatus("🖼️ Generando imagen...", "info");
            
            try {
                const iframeDoc = currentIframe.contentDocument;
                if (!iframeDoc || !iframeDoc.body) {
                    throw new Error("No hay contenido en el iframe");
                }
                
                const canvas = await html2canvas(iframeDoc.body, {
                    scale: 1.5,
                    useCORS: true,
                    backgroundColor: "#ffffff",
                    logging: false,
                    allowTaint: true
                });
                
                const dataURL = canvas.toDataURL("image/webp", 0.9);
                
                const response = await fetch("/export_webp", {
                    method: "POST",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({image: dataURL})
                });
                
                if (!response.ok) {
                    throw new Error("Error al exportar la imagen");
                }
                
                const blob = await response.blob();
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `webpage_${new Date().toISOString().slice(0,10)}.webp`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                
                setStatus("✅ Imagen descargada", "success");
                
            } catch (err) {
                console.error("Error al descargar imagen:", err);
                setStatus("❌ Error al descargar: " + err.message, "error");
            }
        });
    }
    
    // Descargar ZIP
    const downloadZipBtn = document.getElementById("download-zip");
    if (downloadZipBtn) {
        downloadZipBtn.addEventListener("click", async () => {
            if (!currentIframe.srcdoc || currentIframe.srcdoc === "about:blank") {
                alert("⚠️ Primero genera una página para descargar.");
                return;
            }
            
            let title = prompt("📦 Nombre del proyecto (para el archivo ZIP):", "mi_proyecto_web");
            if (title === null) return;
            
            title = title.trim() || "mi_proyecto_web";
            
            setStatus("📦 Preparando archivos...", "info");
            
            try {
                const response = await fetch("/download_project", {
                    method: "POST",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({title: title})
                });
                
                if (!response.ok) {
                    const err = await response.json().catch(() => ({}));
                    throw new Error(err.error || "Error al generar ZIP");
                }
                
                const blob = await response.blob();
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `${title.replace(/[^\w\s]/gi, '').replace(/\s+/g, '_')}.zip`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                
                setStatus("✅ Descarga iniciada", "success");
                
            } catch (err) {
                console.error("Error al descargar ZIP:", err);
                setStatus("❌ Error: " + err.message, "error");
            }
        });
    }
    
    // Limpiar vista previa
    const clearPreviewBtn = document.getElementById("clear-preview");
    if (clearPreviewBtn) {
        clearPreviewBtn.addEventListener("click", () => {
            if (confirm("¿Estás seguro de que quieres limpiar la vista previa?")) {
                currentIframe.srcdoc = "";
                navigationHistory = [];
                currentPageIndex = -1;
                promptInput.value = "";
                setStatus("");
                showPreviewOverlay(false);
            }
        });
    }
    
    // Recargar vista previa
    const refreshPreviewBtn = document.getElementById("refresh-preview");
    if (refreshPreviewBtn) {
        refreshPreviewBtn.addEventListener("click", () => {
            if (navigationHistory.length > 0 && currentPageIndex >= 0) {
                const currentPage = navigationHistory[currentPageIndex];
                currentIframe.srcdoc = currentPage.html;
                setStatus("🔄 Vista recargada", "info");
                setTimeout(() => {
                    setupIframeNavigation();
                }, 300);
            } else {
                alert("No hay página para recargar. Genera una nueva primero.");
            }
        });
    }
    
    // ==================== INICIALIZACIÓN ====================
    
    // Inicializar vistas previas de colores
    updateColorPreviews();
    
    // Inicializar overlay
    showPreviewOverlay(false);
    
    // Auto-guardar prompt en localStorage
    promptInput.addEventListener("input", () => {
        localStorage.setItem('last_prompt', promptInput.value);
    });
    
    // Recuperar último prompt
    const lastPrompt = localStorage.getItem('last_prompt');
    if (lastPrompt) {
        promptInput.value = lastPrompt;
    }
    
    // Atajos de teclado
    document.addEventListener('keydown', (e) => {
        // Ctrl+Enter para generar
        if (e.ctrlKey && e.key === 'Enter' && !generateBtn.disabled) {
            generateBtn.click();
        }
        
        // Esc para limpiar
        if (e.key === 'Escape') {
            promptInput.value = '';
            promptInput.focus();
        }
    });
    
    // Foco automático en el textarea
    promptInput.focus();
    
    // Mostrar mensaje de ayuda inicial
    setTimeout(() => {
        if (!navigationHistory.length) {
            showPreviewOverlay(true);
        }
    }, 2000);
    
    console.log("✅ IA Web Creator inicializado correctamente");
});