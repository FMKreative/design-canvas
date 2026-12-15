window.board = {
  "title": "Cairn / Onboarding",
  "rounds": [
    {
      "title": "First steps and offline maps",
      "variants": [
        {
          "id": "01A",
          "name": "Field guide",
          "screens": [
            { "src": "screenshots/01A-1.jpg", "width": 390, "height": 844, "name": "Welcome" },
            { "src": "screenshots/01A-2.jpg", "width": 390, "height": 844, "name": "Offline maps" }
          ]
        },
        {
          "id": "01B",
          "name": "Journal",
          "screens": [
            { "src": "screenshots/01B-1.jpg", "width": 390, "height": 844, "name": "Welcome" },
            { "src": "screenshots/01B-2.jpg", "width": 390, "height": 844, "name": "Offline maps" }
          ]
        }
      ]
    },
    {
      "title": "Welcome screen variations",
      "basedOn": ["01A", "01B"],
      "variants": [
        {
          "id": "02A",
          "name": "Full bleed",
          "prototype": "prototypes/02B.html#full",
          "screens": [
            { "src": "screenshots/02A.jpg", "width": 390, "height": 844 }
          ]
        },
        {
          "id": "02B",
          "name": "Postcard",
          "prototype": "prototypes/02B.html",
          "screens": [
            { "src": "screenshots/02B.jpg", "width": 390, "height": 844 }
          ]
        },
        {
          "id": "02C",
          "name": "Arch",
          "prototype": "prototypes/02B.html#stamp",
          "screens": [
            { "src": "screenshots/02C.jpg", "width": 390, "height": 844 }
          ]
        }
      ]
    }
  ]
};
