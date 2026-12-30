# Umbra

Open index.html in a modern browser. All image processing runs locally. No build or server is required.

## GitHub Pages

1. Unzip the project and add index.html and app.js to the root of your repository on main.
2. In Settings → Pages choose Deploy from a branch, then main and / (root). Save.
3. Open the site link shown by GitHub after deployment.

## Making the lamp

Choose a bold, centered image with a plain background. Adjust threshold and invert if needed. Lower detail makes wider steps for hand cutting. Check the template before printing. Fine parts can be fragile.

Print A4 portrait at 100% with headers and footers off. Check the 50 mm bar. Use opaque card, a cutting mat and a sharp craft knife. Follow the printed guide. Use clear tape across gaps if needed to keep the panels square. Keep the printed face visible inside the box. Use only a cool, small single LED. A large or diffused light blurs the result.

## Geometry and limitations

The 50 mm square base sits on the wall. Four 60 mm panels extend toward a point light 70 mm from the wall. At depth z, each panel cell casts a shadow magnified by 70 / (70 − z). The app samples the source at that projected location and connects unsupported pieces back toward the base. The preview shows the resulting mask, including the opaque center. The theoretical field is 350 mm square. Paper thickness, bridges, light size and alignment affect the real shadow. The design has not been physically tested.
