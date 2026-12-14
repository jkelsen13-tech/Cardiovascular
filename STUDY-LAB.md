# Interactive study guide

Use these activities directly from the study menu or open one from a related slide. **Return to course** takes you back to the saved slide with audio paused. Selecting a practice answer in a lab does not mark a course lesson complete.

## Follow one breath

1. Open **Lungs & airways**. Tap the patient's right middle lobe, on your left in the front view. Choose **Follow the right middle lobe** to see the bronchus that supplies it. Use the level selector to move between the 13 views. The selected branch carries over to the magnified views.
2. At **Trachea**, choose a landmark, then use **Isolate** to see its shape. Follow the epiglottis and laryngeal cartilages down to the tracheal rings. Find the carina where the airway branches. Compare a smaller bronchus with a bronchiole. In 3D, **Cartilage plates** shows the outside of the bronchus. Choose **Airway lumen** to look inside. At the bronchiole, select **Smooth muscle** and set the width to 50%. A circular opening now has 25% of the original area. The slider changes this local drawing. The breathing chart and the ventilation calculator have independent inputs.
3. Step from a terminal bronchiole into the respiratory zone. Find the first alveoli, then look into a duct and a sac. Tap one pocket in the sac to open an alveolus. In 3D, **Pulmonary capillaries** turns it around to show the network on the outside. Select **Alveolar air space** to look back inside.
4. At the membrane, choose just oxygen or just carbon dioxide. Scrub from inhalation to exhalation. Bulk airflow reverses while each gas still follows its pressure gradient in this example. Check a prediction before moving on.

The lobe and named airway geometry comes from the [Human Reference Atlas derivatives in this repository](docs/RESPIRATORY-EXPLORER.md). The diaphragm, ribs, deformation and magnified tissue are illustrations. Relative sizes change between levels. The model does not predict a person's airway resistance, gas exchange or capnogram.

### Reading the slides alongside the model

The upper airway activity follows [pages 57–60](private-course/page/58.png). See the [laryngeal cartilage reference](https://www.ncbi.nlm.nih.gov/books/NBK553185/), [tracheal anatomy](https://www.ncbi.nlm.nih.gov/books/NBK556044/) and [Columbia histology slides](https://histologylab.ctl.columbia.edu/lab11/respiratory-system-slides/). Four [source cartilages](respiratory-study/assets/ATTRIBUTION.md) use the same atlas coordinates as the airways. These structures show landmarks. Vocal folds and the motion of swallowing are outside this model.

The breathing activities use [page 62](private-course/page/62.png), the landmarks on [page 72](private-course/page/72.png) and the ventilation sequence on pages 73–80. Pages 62 and 77 use broader wording about the end of the airway. The model treats the terminal bronchiole as the last conducting branch. Alveoli first interrupt the walls of respiratory bronchioles. See the [University of Leeds histology guide](https://histology.leeds.ac.uk/home/respiratory/respiratory/) and [Southern Illinois University respiratory histology](https://histology.siu.edu/crr/rsguide.htm). The original slides are preserved.

For the gross anatomy, compare the [lung lobes and fissures](https://www.ncbi.nlm.nih.gov/books/NBK470197/) and [diaphragm](https://www.ncbi.nlm.nih.gov/books/NBK519558/). The magnified barrier shows the thin region where the supporting layers meet. Compare [Columbia's electron micrographs](https://www.columbia.edu/itc/hs/medical/sbpm_histology_2009/lab/lab10_micrograph.html). The [airway resistance overview](https://www.ncbi.nlm.nih.gov/books/NBK542183/) explains why diameter matters.

## Connect valves, pressure and flow

Open **Inside the heart** and choose **Chambers**. Try **Practice finding chambers**. Select a structure on the model or choose a name. After an attempt, compare the location with the feedback. The corresponding course material starts on [page 123](private-course/page/123.png).

In **Valves**, select the mitral valve. Jump from **Filling** to **Pressure rises** and then **Ejection**. Track the mitral and aortic valves together. Repeat with the tricuspid and pulmonary valves. In the mitral and tricuspid views, follow **Cords** to the **Papillary muscles**. The [two outflow valves](https://guides.hostos.cuny.edu/bio140/6-27) close without these supports. The phase buttons and explanation follow the selected side. The two sides can change at slightly different times. See [pages 132–139](private-course/page/132.png), the [Minnesota valve atlas](https://www.vhlab.umn.edu/atlas/anatomy-tutorial/cardiac-valve-nomenclature.shtml) and [CV Physiology on isovolumetric contraction](https://cvphysiology.com/heart-disease/hd002b).

Use **Trace blood** to predict the next vessel or chamber. Open **Where does blood go next?** before advancing. Use **Next stop** to move along the route. **Play beat** changes the heart’s timing. Open **Beat timing, speed & phases** below the model to compare pressure and flow with the outflow valve open and closed. The [arterial compliance model](https://pmc.ncbi.nlm.nih.gov/articles/PMC9487275/) explains why the capillaries still receive blood between ejections. The [pulmonary vein flow reference](https://rwjms1.rwjms.rutgers.edu/shindler/pvein.html) describes a brief reversal during atrial contraction.

In **Electrical signal**, tap P, QRS or T on the EKG to pause the model there. Use **Next stage** or the arrow keys on the tracing to compare electrical activation and mechanical contraction. The light band marks the part of the tracing you are viewing. A selected node stays selected for inspection while the signal moves. See [basic EKG waves](https://ecg.utah.edu/lesson/1) and [Stony Brook’s electrophysiology chapter](https://renaissance.stonybrookmedicine.edu/sites/default/files/ECG%20Nada%20Chapter.pdf#page=5). The course introduces this on [pages 208–216](private-course/page/208.png). See the NHLBI guides to [blood flow](https://www.nhlbi.nih.gov/health/heart/blood-flow) and [electrical activation](https://www.nhlbi.nih.gov/health/heart/heart-beats).

The 3D anatomy retains the atlas source meshes. Working leaflet shapes, cords, valve attachment lines, chamber motion, blood displays and enlarged electrical landmarks are teaching reconstructions. The [model](docs/HEART-V3-NUMERICAL-MODEL.md) supplies the valve states and clock. For the moving valve surfaces, two display poses follow the model's open and closed states. The [anatomy notes](docs/HEART-V3-ANATOMY.md) describe the limitations.

## Read a rhythm strip

**Read an EKG** opens course example 3.1 from [page 429](private-course/page/429.png). The paper speed for this strip is 25 mm/s. One small horizontal square represents 0.04 s. Use the same landmarks on successive beats. For measurement, drag the guides or choose an endpoint and tap the paper. The arrow buttons move by one small square. With the paper focused, use the arrow keys and Enter.

| Step | Try this first | Compare with the worked example |
| --- | --- | --- |
| Regularity | Mark three consecutive R peaks. | [Page 430](private-course/page/430.png) shows similar R–R intervals. |
| Rate | Count all the QRS complexes in six seconds. | [Page 431](private-course/page/431.png) shows eight, giving an estimate of 80 bpm. |
| P waves | Find the small wave before beat 6. Check other beats. | [Page 433](private-course/page/433.png) shows a similar P before each QRS. |
| PR interval | Measure from P onset to QRS onset. | [Page 434](private-course/page/434.png) shows about four squares or 0.16 s. |
| QRS width | Measure from the first deflection to the J point. | [Page 435](private-course/page/435.png) shows about two squares or 0.08 s. |
| QT interval | Estimate QRS onset to the end of the T wave. | [Page 436](private-course/page/436.png) illustrates about 0.40 s. The end is indistinct, so the exact endpoint is left for comparison. |

These guides belong to this one course strip. QT and rate-corrected QT are different measurements. The exercise adds no clinical grading rules or new scored ECG fields. See [University of Utah ECG measurement guidance](https://ecg.utah.edu/lesson/2) and the [basic ECG interpretation chapter](https://www.ncbi.nlm.nih.gov/books/NBK594493/). **Choose a practice strip** opens the independent trainer.

## Controls and listening

- The audio bar offers related course recordings. Each of the 13 airway levels, five heart views and six EKG steps has its own short study prompt. You can read these on screen. A **Listen** button appears when a local English speech voice is available. Changing the exercise stops the prompt. No remote speech service is called by the prompt reader.
- In 3D, drag with a mouse or enable touch rotation. With the model focused, arrow keys turn it and plus and minus zoom. Leave touch rotation off to scroll normally.
- When graphics are unavailable, use the interactive illustration. The breath and heart controls still work. Select a structure by touch or with Tab and Enter. Illustrated views are deliberately simplified.
- This is a learning tool. Clinical accuracy, assistive technology on physical devices and complete human listening review require separate review.

## Developer checks

Use the same local HTTP server as in the [README](README.md). The browser scripts require Playwright and Chromium. Set `CHROMIUM_PATH` for a local Chromium executable or `CARDIO_BASE_URL` for a different server. The new browser scripts only write screenshots if `REVIEW_OUT` is set. `STUDY_TIMEOUT` overrides the browser timeout in milliseconds. Set `NATIVE_WEBGL=1` for the browser’s default graphics renderer in the 3D study tests.

```sh
node tools/simulators/explorer.cjs
node tools/simulators/geometry.cjs
python3 tools/simulators/derive-airway-support.py --check
node tools/simulators/airway-cutaways.cjs
node tools/simulators/atlas-valves.cjs
node tools/simulators/illustrated-study.cjs
node tools/simulators/interactive-study.cjs
node tools/simulators/heart-ekg-study.cjs
node tools/sequential-course/release-contract.cjs
```

The illustrated test uses muted audio and synthetic voice events. It checks which narration is offered, local voice selection, cancellation and return to the saved slide. It cannot assess pronunciation or hardware audio. Keep the two entry files identical and update the runtime hashes in `BUILD-IDENTITY.json` whenever a shipped file changes.
