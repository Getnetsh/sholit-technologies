"""Card text and artwork the website used to hard-code for each product.

These values are copied into the products table once, so admins see and edit exactly
what the public site shows. After that, the database is the only source.
"""

PRODUCT_CARD_DEFAULTS: dict[str, dict] = {
    "dagu": {
        "description": "Private messaging, voice and video calls, and online meetings.",
        "logo_url": "/products/dagu.png", "image_url": "/products/dagu.png", "cta_label": "Get started free",
        "category_am": "መልዕክት ልውውጥ", "tagline_am": "የግል ግንኙነትዎ በአንድ ቦታ።",
        "description_am": "የግል መልዕክቶችን፣ የድምፅና የቪዲዮ ጥሪዎችን እና የመስመር ላይ ስብሰባዎችን ያቀላጥፉ።",
        "benefits_am": ["የግል መልዕክት ልውውጥ", "የድምፅና የቪዲዮ ጥሪ", "የመስመር ላይ ስብሰባ"], "cta_label_am": "በነፃ ይጀምሩ",
    },
    "yeneta": {
        "description": "An offline-first way to learn Amharic Fidel, Ge’ez numerals, and the Ethiopian calendar.",
        "logo_url": "/products/yeneta.svg", "image_url": "/products/yeneta-share.png", "cta_label": "Start learning free",
        "category_am": "ትምህርት", "tagline_am": "አማርኛን በራስዎ ፍጥነት ይማሩ።",
        "description_am": "የአማርኛ ፊደላትን፣ የግዕዝ ቁጥሮችን እና የኢትዮጵያን የቀን አቆጣጠር ያለ ኢንተርኔት ይማሩ።",
        "benefits_am": ["ከመስመር ውጭ መማር", "የአማርኛ ፊደላት", "የግዕዝ ቁጥሮችና የኢትዮጵያ ቀን አቆጣጠር"], "cta_label_am": "በነፃ መማር ይጀምሩ",
    },
    "yeneguday": {
        "description": "Product information is being prepared for the Sholit directory.",
        "description_am": "የዚህ ምርት መረጃ በሾሊት ማውጫ ውስጥ እየተዘጋጀ ነው።",
    },
    "melaex": {
        "description": "Send parcels, carry cargo, and share rides with verified people.",
        "logo_url": "/products/melaex.png", "image_url": "/products/melaex.png", "cta_label": "Create account",
        "category_am": "መጓጓዣና ሎጂስቲክስ", "description_am": "ፓርሴል ይላኩ፣ ጭነት ያጓጉዙ እና ከተረጋገጡ ሰዎች ጋር ጉዞ ያጋሩ።",
        "benefits_am": ["ፓርሴል መላክ", "ጭነት ማጓጓዝ", "የጋራ ጉዞ"], "cta_label_am": "መለያ ይፍጠሩ",
    },
    "zmove": {
        "description": "Ride booking and driver services for Addis Ababa.",
        "logo_url": "/products/zmove.svg", "image_url": "/products/zmove-share.png", "cta_label": "Get the app",
        "category_am": "መጓጓዣ", "description_am": "በአዲስ አበባ የመኪና ጉዞ ይጠይቁ እና ከሾፌር አገልግሎት ጋር ይገናኙ።",
        "benefits_am": ["የጉዞ መጠየቂያ", "ከሾፌሮች ጋር ግንኙነት"], "cta_label_am": "መተግበሪያውን ያግኙ",
    },
    "zflow": {
        "description": "Create documents, spreadsheets, presentations, and work with PDFs online.",
        "logo_url": "/products/zflow.svg", "image_url": "/products/zflow-share.png", "cta_label": "Open the web app",
        "category_am": "የሥራ ምርታማነት", "description_am": "ሰነዶችን፣ የተመን ሉሆችንና የዝግጅት ማቅረቢያዎችን ይፍጠሩ፤ የPDF ፋይሎችንም ያስተዳድሩ።",
        "benefits_am": ["ሰነዶችን ማዘጋጀት", "የተመን ሉሆችና ማቅረቢያዎች", "የPDF ሥራዎች"], "cta_label_am": "የድር መተግበሪያውን ይክፈቱ",
    },
    "afalig": {
        "description": "Browse local homes, vehicles, jobs, and marketplace listings.",
        "logo_url": "/products/afalig.png", "image_url": "/products/afalig-share.jpeg", "cta_label": "Browse Listings",
        "category_am": "ገበያ", "description_am": "በአካባቢዎ ያሉ ቤቶችን፣ ተሽከርካሪዎችን፣ ሥራዎችንና ሌሎች ማስታወቂያዎችን ያስሱ።",
        "benefits_am": ["ቤቶችና ንብረቶች", "ተሽከርካሪዎች", "የሥራና የገበያ ማስታወቂያዎች"], "cta_label_am": "ማስታወቂያዎችን ይመልከቱ",
    },
    "sholgo": {
        "description": "A bus travel service for discovering departures and managing journeys.",
        "logo_url": "/products/sholgo.svg", "image_url": "/products/sholgo-share.png", "cta_label": "Search routes",
        "category_am": "የአውቶቡስ ጉዞ", "description_am": "የአውቶቡስ መነሻዎችን ይፈልጉ እና ጉዞዎን በአንድ ቦታ ያስተዳድሩ።",
        "benefits_am": ["የመነሻ ጊዜዎችን መፈለግ", "የጉዞ ዝርዝሮችን ማስተዳደር"], "cta_label_am": "መስመሮችን ይፈልጉ",
    },
}

NEW_COLUMNS = {
    "description_am": "TEXT",
    "tagline_am": "VARCHAR(200)",
    "category_am": "VARCHAR(80)",
    "benefits_am": "JSON",
    "cta_label": "VARCHAR(80)",
    "cta_label_am": "VARCHAR(80)",
    "card_background": "VARCHAR(7)",
}


def backfill_statements(dialect: str):
    """Yield (sql, params) that fill empty card fields with the old hard-coded values."""
    import json

    placeholder = "?" if dialect == "sqlite" else "%s"
    for slug, values in PRODUCT_CARD_DEFAULTS.items():
        for field, value in values.items():
            if field == "benefits_am":
                empty = f"({field} IS NULL OR {field} = '[]' OR {field} = 'null')"
                if dialect != "sqlite":
                    empty = f"({field} IS NULL OR {field}::text IN ('[]', 'null'))"
                value = json.dumps(value, ensure_ascii=False)
            else:
                empty = f"({field} IS NULL OR {field} = '')"
            yield (f"UPDATE products SET {field} = {placeholder} WHERE slug = {placeholder} AND {empty}", (value, slug))
