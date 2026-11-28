export const productAm: Record<string, { category?: string; tagline?: string; description: string; benefits: string[] }> = {
  dagu: { category: "መልዕክት ልውውጥ", tagline: "የግል ግንኙነትዎ በአንድ ቦታ።", description: "የግል መልዕክቶችን፣ የድምፅና የቪዲዮ ጥሪዎችን እና የመስመር ላይ ስብሰባዎችን ያቀላጥፉ።", benefits: ["የግል መልዕክት ልውውጥ", "የድምፅና የቪዲዮ ጥሪ", "የመስመር ላይ ስብሰባ"] },
  yeneta: { category: "ትምህርት", tagline: "አማርኛን በራስዎ ፍጥነት ይማሩ።", description: "የአማርኛ ፊደላትን፣ የግዕዝ ቁጥሮችን እና የኢትዮጵያን የቀን አቆጣጠር ያለ ኢንተርኔት ይማሩ።", benefits: ["ከመስመር ውጭ መማር", "የአማርኛ ፊደላት", "የግዕዝ ቁጥሮችና የኢትዮጵያ ቀን አቆጣጠር"] },
  yeneguday: { description: "የዚህ ምርት መረጃ በሾሊት ማውጫ ውስጥ እየተዘጋጀ ነው።", benefits: [] },
  melaex: { category: "መጓጓዣና ሎጂስቲክስ", description: "ፓርሴል ይላኩ፣ ጭነት ያጓጉዙ እና ከተረጋገጡ ሰዎች ጋር ጉዞ ያጋሩ።", benefits: ["ፓርሴል መላክ", "ጭነት ማጓጓዝ", "የጋራ ጉዞ"] },
  zmove: { category: "መጓጓዣ", description: "በአዲስ አበባ የመኪና ጉዞ ይጠይቁ እና ከሾፌር አገልግሎት ጋር ይገናኙ።", benefits: ["የጉዞ መጠየቂያ", "ከሾፌሮች ጋር ግንኙነት"] },
  zflow: { category: "የሥራ ምርታማነት", description: "ሰነዶችን፣ የተመን ሉሆችንና የዝግጅት ማቅረቢያዎችን ይፍጠሩ፤ የPDF ፋይሎችንም ያስተዳድሩ።", benefits: ["ሰነዶችን ማዘጋጀት", "የተመን ሉሆችና ማቅረቢያዎች", "የPDF ሥራዎች"] },
  afalig: { category: "ገበያ", description: "በአካባቢዎ ያሉ ቤቶችን፣ ተሽከርካሪዎችን፣ ሥራዎችንና ሌሎች ማስታወቂያዎችን ያስሱ።", benefits: ["ቤቶችና ንብረቶች", "ተሽከርካሪዎች", "የሥራና የገበያ ማስታወቂያዎች"] },
  sholgo: { category: "የአውቶቡስ ጉዞ", description: "የአውቶቡስ መነሻዎችን ይፈልጉ እና ጉዞዎን በአንድ ቦታ ያስተዳድሩ።", benefits: ["የመነሻ ጊዜዎችን መፈለግ", "የጉዞ ዝርዝሮችን ማስተዳደር"] },
};

export const productCtaAm: Record<string, string> = {
  dagu: "በነፃ ይጀምሩ", yeneta: "በነፃ መማር ይጀምሩ", melaex: "መለያ ይፍጠሩ", zmove: "መተግበሪያውን ያግኙ", zflow: "የድር መተግበሪያውን ይክፈቱ", afalig: "ማስታወቂያዎችን ይመልከቱ", sholgo: "መስመሮችን ይፈልጉ",
};
