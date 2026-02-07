from flask import Flask, render_template, request, jsonify, send_file, redirect, url_for
import requests
from zipfile import ZipFile
import os
import io
import datetime
import base64
import re

app = Flask(__name__)

OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "qwen3-coder:480b-cloud"

# Guardaremos el último HTML generado
LAST_GENERATED_HTML = ""


def call_ollama(prompt: str) -> str:
    # Análisis automático del prompt para extraer parámetros
    params = extract_parameters(prompt)
    
    system_instruction = f"""
You are an AI that generates HTML and CSS only.

DESIGN PARAMETERS (extracted from user prompt):
- Color Scheme: {params['colors']}
- Theme: {params['theme']}
- Typography: {params['typography']}
- Additional Requirements: {params['additional']}

Requirements:
1. Generate a complete HTML document with embedded CSS.
2. Use the specified color scheme, theme, and typography consistently.
3. CSS can be inline or in <style> tag in <head>.
4. NO JavaScript, NO explanations, NO comments in natural language.
5. Navigation: Use <a> tags with href attributes.
6. Internal links: Use "#section-id" or descriptive hrefs like "about.html", "contact.html".
7. External links: Use full URLs with http:// or https://.
8. All links must have clear, descriptive text content.
9. Response must be pure HTML (with embedded CSS).
10. Include proper viewport meta tag for mobile responsiveness.
11. Use semantic HTML5 elements (header, nav, main, section, article, footer).
12. Ensure all navigation menus are functional and properly structured.

COLOR SCHEME GUIDELINES:
- Primary color: {params['primary_color']}
- Secondary color: {params['secondary_color']}
- Background color: {params['background_color']}
- Text color: {params['text_color']}
- Accent color: {params['accent_color']}

TYPOGRAPHY GUIDELINES:
- Main font: {params['main_font']}
- Headings font: {params['heading_font']}
- Font sizes and weights should follow modern web design principles.
"""

    full_prompt = f"""{system_instruction}

User requirement:
{prompt}
"""

    payload = {
        "model": MODEL_NAME,
        "prompt": full_prompt,
        "stream": False
    }

    try:
        resp = requests.post(OLLAMA_URL, json=payload, timeout=120)
        resp.raise_for_status()
        data = resp.json()
        return data.get("response", "").strip()
    except Exception as e:
        print("Error calling Ollama:", e)
        return f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Error</title>
    <style>
        body {{ font-family: Arial, sans-serif; padding: 40px; text-align: center; }}
        h1 {{ color: #dc2626; }}
        p {{ color: #6b7280; }}
    </style>
</head>
<body>
    <h1>Error generando página</h1>
    <p>{str(e)[:200]}</p>
</body>
</html>
        """

def extract_parameters(prompt: str) -> dict:
    """Extrae parámetros de diseño del prompt del usuario"""
    prompt_lower = prompt.lower()
    
    # Detección de colores
    colors = detect_colors(prompt_lower)
    
    # Detección de temas
    theme = detect_theme(prompt_lower)
    
    # Detección de tipografías
    typography = detect_typography(prompt_lower)
    
    # Detección de parámetros específicos
    primary_color = extract_color(prompt_lower, "primario", "#2563eb")
    secondary_color = extract_color(prompt_lower, "secundario", "#7c3aed")
    background_color = extract_color(prompt_lower, "fondo", "#ffffff")
    text_color = extract_color(prompt_lower, "texto", "#111827")
    accent_color = extract_color(prompt_lower, "acento", "#10b981")
    
    main_font = extract_font(prompt_lower, "principal", "system-ui, sans-serif")
    heading_font = extract_font(prompt_lower, "titulos", "system-ui, sans-serif")
    
    return {
        'colors': colors,
        'theme': theme,
        'typography': typography,
        'primary_color': primary_color,
        'secondary_color': secondary_color,
        'background_color': background_color,
        'text_color': text_color,
        'accent_color': accent_color,
        'main_font': main_font,
        'heading_font': heading_font,
        'additional': prompt  # El prompt completo como requisitos adicionales
    }

def detect_colors(prompt: str) -> str:
    """Detección de esquemas de color mencionados"""
    color_keywords = {
        'oscuro': 'dark',
        'claro': 'light',
        'minimalista': 'minimal',
        'colorido': 'colorful',
        'pastel': 'pastel',
        'neón': 'neon',
        'monocromático': 'monochromatic',
        'azul': 'blue',
        'rojo': 'red',
        'verde': 'green',
        'morado': 'purple',
        'naranja': 'orange',
        'amarillo': 'yellow'
    }
    
    detected = []
    for keyword, color in color_keywords.items():
        if keyword in prompt:
            detected.append(color)
    
    return ", ".join(detected) if detected else "modern blue gradient"

def detect_theme(prompt: str) -> str:
    """Detección de temas mencionados"""
    theme_keywords = {
        'portfolio': 'portfolio',
        'landing': 'landing page',
        'blog': 'blog',
        'ecommerce': 'e-commerce',
        'corporativo': 'corporate',
        'restaurante': 'restaurant',
        'gimnasio': 'gym/fitness',
        'educativo': 'educational',
        'creativo': 'creative',
        'tecnología': 'tech',
        'salud': 'health',
        'viajes': 'travel'
    }
    
    for keyword, theme in theme_keywords.items():
        if keyword in prompt:
            return theme
    
    return "modern website"

def detect_typography(prompt: str) -> str:
    """Detección de tipografías mencionadas"""
    font_keywords = {
        'moderna': 'modern sans-serif',
        'elegante': 'elegant serif',
        'minimalista': 'clean sans-serif',
        'clásica': 'classic serif',
        'redondeada': 'rounded sans-serif',
        'futurista': 'futuristic sans-serif',
        'manual': 'handwritten',
        'monoespaciada': 'monospace'
    }
    
    for keyword, font_style in font_keywords.items():
        if keyword in prompt:
            return font_style
    
    return "modern sans-serif"

def extract_color(prompt: str, keyword: str, default: str) -> str:
    """Extrae un color específico del prompt"""
    patterns = [
        rf'{keyword}[:=]\s*(#[0-9a-fA-F]+|\w+)',
        rf'{keyword}\s+(#[0-9a-fA-F]+|\w+)'
    ]
    
    for pattern in patterns:
        match = re.search(pattern, prompt)
        if match:
            color = match.group(1)
            if color.startswith('#'):
                return color
            # Convertir nombres de colores básicos a códigos hex
            color_map = {
                'rojo': '#ff0000', 'red': '#ff0000',
                'azul': '#0000ff', 'blue': '#0000ff',
                'verde': '#00ff00', 'green': '#00ff00',
                'amarillo': '#ffff00', 'yellow': '#ffff00',
                'morado': '#800080', 'purple': '#800080',
                'naranja': '#ffa500', 'orange': '#ffa500',
                'negro': '#000000', 'black': '#000000',
                'blanco': '#ffffff', 'white': '#ffffff',
                'gris': '#808080', 'gray': '#808080'
            }
            return color_map.get(color.lower(), default)
    
    return default

def extract_font(prompt: str, keyword: str, default: str) -> str:
    """Extrae una tipografía específica del prompt"""
    patterns = [
        rf'{keyword}[:=]\s*([\w\s,\'-]+)',
        rf'{keyword}\s+([\w\s,\'-]+)',
        rf'font-{keyword}[:=]\s*([\w\s,\'-]+)'
    ]
    
    for pattern in patterns:
        match = re.search(pattern, prompt)
        if match:
            font = match.group(1).strip()
            font_map = {
                'arial': 'Arial, sans-serif',
                'helvetica': 'Helvetica, Arial, sans-serif',
                'times': 'Times New Roman, serif',
                'georgia': 'Georgia, serif',
                'verdana': 'Verdana, sans-serif',
                'tahoma': 'Tahoma, sans-serif',
                'courier': 'Courier New, monospace',
                'roboto': "'Roboto', sans-serif",
                'opensans': "'Open Sans', sans-serif",
                'lato': "'Lato', sans-serif",
                'montserrat': "'Montserrat', sans-serif",
                'poppins': "'Poppins', sans-serif",
                'playfair': "'Playfair Display', serif"
            }
            return font_map.get(font.lower(), font)
    
    return default

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/generate", methods=["POST"])
def generate():
    global LAST_GENERATED_HTML

    data = request.get_json(force=True)
    prompt = data.get("prompt", "").strip()
    if not prompt:
        return jsonify({"error": "Empty prompt"}), 400

    html = call_ollama(prompt)
    LAST_GENERATED_HTML = html

    return jsonify({"html": html})

@app.route("/navigate", methods=["POST"])
def navigate():
    """Maneja la navegación desde páginas generadas"""
    data = request.get_json(force=True)
    url = data.get("url", "").strip()
    action = data.get("action", "").strip()
    prompt = data.get("prompt", "").strip()
    context = data.get("context", "").strip()
    
    if not url and not prompt:
        return jsonify({"error": "No URL or prompt provided"}), 400
    
    if action == "generate_new":
        # Usar prompt proporcionado o crear uno basado en el contexto
        if not prompt and context:
            # Extraer el nombre de la página del URL o usar un nombre genérico
            page_name = url.split("/")[-1].split(".")[0] if url else "nueva_pagina"
            if page_name in ["", "#", "index", "home"]:
                page_name = "inicio"
            
            # Mapear nombres de página a prompts específicos
            page_prompts = {
                "inicio": f"Crear página principal para: {context}",
                "home": f"Crear home page para: {context}",
                "about": f"Crear página 'Sobre Nosotros' para: {context}",
                "nosotros": f"Crear página 'Sobre Nosotros' para: {context}",
                "contact": f"Crear página de contacto para: {context}",
                "contacto": f"Crear página de contacto para: {context}",
                "services": f"Crear página de servicios para: {context}",
                "servicios": f"Crear página de servicios para: {context}",
                "products": f"Crear página de productos para: {context}",
                "productos": f"Crear página de productos para: {context}",
                "blog": f"Crear página de blog para: {context}",
                "galeria": f"Crear galería para: {context}",
                "gallery": f"Crear galería para: {context}",
                "portfolio": f"Crear portfolio para: {context}"
            }
            
            prompt = page_prompts.get(page_name.lower(), f"Crear página de {page_name} para: {context}")
        
        html = call_ollama(prompt)
        global LAST_GENERATED_HTML
        LAST_GENERATED_HTML = html
        return jsonify({"html": html, "type": "internal", "title": prompt})
    
    elif action == "external":
        return jsonify({"redirect": url, "type": "external"})
    
    return jsonify({"error": "Invalid action"}), 400

@app.route("/download_project", methods=["POST"])
def download_project():
    global LAST_GENERATED_HTML

    if not LAST_GENERATED_HTML:
        return jsonify({"error": "No HTML generated"}), 400

    title = request.json.get("title", "landing")
    title = title.replace(" ", "_").lower()

    date_str = datetime.datetime.now().strftime("%Y-%m-%d_%H-%M")
    folder_name = f"{title}_{date_str}"

    zip_buffer = io.BytesIO()

    with ZipFile(zip_buffer, "w") as zip_file:
        zip_file.writestr(f"{folder_name}/index.html", LAST_GENERATED_HTML)
        zip_file.writestr(f"{folder_name}/style.css", "/* CSS está incluido en el HTML */")

    zip_buffer.seek(0)

    return send_file(
        zip_buffer,
        mimetype="application/zip",
        as_attachment=True,
        download_name=f"{folder_name}.zip"
    )

@app.route("/export_webp", methods=["POST"])
def export_webp():
    data = request.json.get("image")
    if not data:
        return jsonify({"error": "No image data"}), 400

    header, encoded = data.split(",", 1)
    img_bytes = base64.b64decode(encoded)

    date_str = datetime.datetime.now().strftime("%Y-%m-%d_%H-%M")
    filename = f"landing_{date_str}.webp"

    return send_file(
        io.BytesIO(img_bytes),
        mimetype="image/webp",
        as_attachment=True,
        download_name=filename
    )

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)