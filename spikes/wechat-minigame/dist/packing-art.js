// Generated from demo/packing-art.js by build.mjs. Do not edit.
// Runtime resource projection; authored materials and live geometry remain separate.
const PACKING_ART_ASSETS=Object.freeze([
  {
    "id": "pk-cabin-single",
    "file": "pk-cabin-single.png",
    "source": "demo/assets/packing/cabin/single-shell.png",
    "sourceWidth": 768,
    "sourceHeight": 676,
    "copySource": true,
    "provenance": "assets/art/journal-source/play/packing/prompts.json"
  },
  {
    "id": "pk-cabin-wide",
    "file": "pk-cabin-wide.png",
    "source": "demo/assets/packing/cabin/wide-shell.png",
    "sourceWidth": 896,
    "sourceHeight": 521,
    "copySource": true,
    "provenance": "assets/art/journal-source/play/packing/prompts.json"
  },
  {
    "id": "pk-paper-panel",
    "file": "pk-paper-panel.png",
    "source": "demo/assets/packing/ui/paper-panel.png",
    "sourceWidth": 600,
    "sourceHeight": 125,
    "copySource": true,
    "provenance": "assets/art/journal-source/play/packing/ui-materials.source.json",
    "nativePackage": "journey-assets"
  },
  {
    "id": "pk-pocket-panel",
    "file": "pk-pocket-panel.png",
    "source": "demo/assets/packing/ui/pocket-panel.png",
    "sourceWidth": 640,
    "sourceHeight": 309,
    "copySource": true,
    "provenance": "assets/art/journal-source/play/packing/ui-materials.source.json",
    "nativePackage": "journey-assets"
  },
  {
    "id": "pk-leather-button",
    "file": "pk-leather-button.png",
    "source": "demo/assets/packing/ui/leather-button.png",
    "sourceWidth": 512,
    "sourceHeight": 340,
    "copySource": true,
    "provenance": "assets/art/journal-source/play/packing/ui-materials.source.json",
    "nativePackage": "journey-assets"
  },
  {
    "id": "pk-cloth",
    "file": "pk-cloth.png",
    "source": "demo/assets/packing/partners/cloth.png",
    "sourceWidth": 70,
    "sourceHeight": 70,
    "copySource": true,
    "provenance": "assets/art/reference/packing-sample/fixed-component-inputs.json"
  }
]);
const PACKING_DRAWING_SPECS=Object.freeze({
  "resources": [
    {
      "id": "pk-cabin-single",
      "width": 768,
      "height": 676,
      "spec": {
        "aperture": {
          "x": 0.181818,
          "y": 0.326761,
          "width": 0.632231,
          "height": 0.502347
        }
      }
    },
    {
      "id": "pk-cabin-wide",
      "width": 896,
      "height": 521,
      "spec": {
        "aperture": {
          "x": 0.108548,
          "y": 0.227538,
          "width": 0.78019,
          "height": 0.478413
        }
      }
    },
    {
      "id": "pk-paper-panel",
      "width": 600,
      "height": 125,
      "spec": {
        "slice": {
          "left": 30,
          "top": 30,
          "right": 30,
          "bottom": 30
        },
        "contentInset": [
          10,
          14,
          10,
          14
        ]
      }
    },
    {
      "id": "pk-pocket-panel",
      "width": 640,
      "height": 309,
      "spec": {
        "slice": {
          "left": 44,
          "top": 62,
          "right": 44,
          "bottom": 38
        },
        "titleAnchor": [
          0.5,
          0.104
        ],
        "contentInset": [
          38,
          16,
          24,
          16
        ]
      }
    },
    {
      "id": "pk-leather-button",
      "width": 512,
      "height": 340,
      "spec": {
        "crop": [
          0,
          240,
          200,
          99
        ],
        "slice": {
          "left": 30,
          "top": 30,
          "right": 30,
          "bottom": 30
        },
        "variants": {
          "base": {
            "crop": [
              0,
              0,
              512,
              155
            ],
            "slice": {
              "left": 26,
              "top": 26,
              "right": 26,
              "bottom": 26
            }
          },
          "primary": {
            "crop": [
              0,
              160,
              512,
              75
            ],
            "slice": {
              "left": 42,
              "top": 30,
              "right": 42,
              "bottom": 30
            }
          },
          "lantern": {
            "crop": [
              224,
              240,
              64,
              91
            ]
          }
        }
      }
    },
    {
      "id": "pk-cloth",
      "width": 70,
      "height": 70,
      "spec": {
        "tileLogicalPixels": 48,
        "opacity": 0.18,
        "edgePolicy": "opaque micro-texture; clip within continuous body, never fill rectangular cell independently"
      }
    },
    {
      "id": "journal-play-sky",
      "width": 720,
      "height": 1280
    },
    {
      "id": "journal-crumpled-paper",
      "width": 683,
      "height": 1024
    }
  ]
});

module.exports={PACKING_ART_ASSETS,PACKING_DRAWING_SPECS};
