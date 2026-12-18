export const VFE_SEEK_BUTTONS = [
    { seek: "start", title: "(CTRL+SHIFT+E) retrocede para o come\u00E7o", label: "|\u25C0" },
    { seek: "-5s", title: "(CTRL+E) retrocede 5 segundos", label: "\u25C05" },
    { seek: "-1s", title: "(SHIFT+E) retrocede 1 segundo", label: "\u25C01" },
    { seek: "-1", title: "(E) retrocede 1 quadro", label: "\u25C0" },
    { seek: "+1", title: "(R) avan\u00E7a 1 quadro", label: "\u25B6" },
    { seek: "+1s", title: "(SHIFT+R) avan\u00E7a 1 segundo", label: "1\u25B6" },
    { seek: "+5s", title: "(CTRL+R) avan\u00E7a 5 segundos", label: "5\u25B6" },
    { seek: "end", title: "(CTRL+SHIFT+R) avan\u00E7a para o final", label: "\u25B6|" },
  ] as const;

export const VFE_STRINGS = {
  buttonClose: "Fechar",
  buttonCopy: "Copiar",
  buttonExtract: "Extrair",
  buttonRetry: "Tentar novamente",
  labelAspectRatio: "Propor\u00E7\u00E3o",
  labelFormat: "Formato",
  labelQuality: "Qualidade",
  shortcutsHint:
    "E/R: \u22131 quadro \u00B7 Shift+E/R: \u22131 s \u00B7 Ctrl+E/R: \u22135 s \u00B7 Ctrl+Shift+E/R: in\u00EDcio/fim \u00B7 Espa\u00E7o/\u2190/\u2192: \u00B11 quadro \u00B7 Shift+\u2190/\u2192: \u00B11 s",
  titleError: "Erro",
  titleFormatExtraction: "Formato e Extra\u00E7\u00E3o:",
  titleExtractBox: "Caixa de Extra\u00E7\u00E3o:",
  titleResetBox: "Redefinir caixa de extra\u00E7\u00E3o",
  titleSwapBox: "Inverter largura e altura",
  videoInfoDefault: "Informa\u00E7\u00F5es do v\u00EDdeo",
} as const;
