# AWIS — Adaptive Intelligent Smart Bandage

**An AI-assisted wound monitoring research platform exploring biological signals, machine learning, and human-centered wound care.**

<p align="center">
  <a href="https://awis.miyukirich.dev/">Live Demo</a> ·
  <a href="https://github.com/miyuki-cell/awis">GitHub Repository</a> ·
  <a href="API.md">API Documentation</a>
</p>

---

## Overview

AWIS (Adaptive Intelligent Smart Bandage) is an experimental research platform exploring how biological signals and machine learning could contribute to more informed wound monitoring.

The project investigates two signal pathways:

- **Volatile Organic Compounds (VOC):** explores changes in volatile compounds associated with wound conditions.
- **Water Vapor Flux (WVF):** explores water vapor-related measurements as another potential source of wound-condition information.

Each signal is processed through an independent machine learning pipeline. The current software implementation combines experimental inference, historical data visualization, a simulation environment, and a 3D visualization of the proposed smart bandage concept.

AWIS is a research and software prototype, not a clinically validated medical device.

## Motivation

Wound care involves more than covering an injury. Dressing selection, hygiene, monitoring, and timely replacement all matter.

The initial motivation behind AWIS came from a personal experience involving a family member who sometimes reopened or reused wound dressings. This made me think about how wound monitoring could become more informative and how dressing-related decisions might be better supported.

AWIS emerged from that question:

**Could biological signals and machine learning help explore a more informed approach to wound monitoring?**

The project approaches this as an experimental research problem rather than claiming to solve clinical wound assessment.

## Key Features

### 1. Machine Learning Inference

AWIS implements two independent classification pipelines:

- VOC classification
- WVF classification

Both pipelines use `StandardScaler` and `LogisticRegression` to explore the distinction between control and infected reference groups in the research dataset.

The dashboard presents model predictions and probability outputs.

### 2. Historical Signal Visualization

The platform provides access to historical observations from the Northwestern mouse wound study.

Users can explore available signal measurements across observation days and reference groups.

### 3. Simulation Lab

The Simulation Lab allows users to explore historical signal scenarios and observe available model outputs.

It is designed as an experimental environment, not a live sensor monitoring system.

### 4. 3D Bandage Visualization

AWIS includes a 3D visualization of the proposed smart bandage design.

The concept explores a modular structure consisting of reusable electronic components and replaceable wound-contact dressing components.

The 3D model represents a proposed design, not a physically validated device.

### 5. Inference History

Successful custom inference requests are stored in an SQLite database.

The backend provides endpoints to retrieve and clear inference history.

### 6. API Integration

The backend exposes REST API endpoints through FastAPI, allowing the frontend to communicate with the machine learning pipelines and historical data services.

## System Architecture

AWIS consists of three main software layers:

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React, Vite, Three.js | Dashboard, visualization, simulation, and user interaction |
| Backend | Python, FastAPI, Uvicorn | API services and inference processing |
| Machine Learning | scikit-learn | Standardization and classification |
| Database | SQLite | Inference history storage |

### Data Flow

1. The frontend requests historical observations or submits a custom signal value.
2. The FastAPI backend processes the request.
3. The appropriate VOC or WVF model generates a classification result.
4. The backend returns the prediction, probability outputs, and relevant limitations.
5. Successful custom inference requests are recorded in SQLite.
6. The frontend displays the results.

## Machine Learning Methodology

### Dataset

The current experimental implementation uses data from the **Northwestern mouse wound study**.

The working dataset contains:

- 20 samples in total.
- 5 control samples.
- 15 infected samples.
- Observation days ranging from Day 0 to Day 30.
- Two investigated signal types: VOC and WVF.

VOC and WVF are treated as separate experimental pathways. Their records are not assumed to represent confirmed paired measurements from the same animals.

### Preprocessing

The machine learning pipelines use feature standardization before classification.

```math
z = \frac{x - \mu_{\text{train}}}{\sigma_{\text{train}}}
```

Where:

- `x` represents the input feature.
- `mu_train` represents the training-set mean.
- `sigma_train` represents the training-set standard deviation.

### Classification

Each signal uses an independent Logistic Regression classifier.

The predicted probability is calculated using the logistic function:

```math
P(y=1|z) = 1 / (1 + e^(-(w^T z + b)))
```

Where:

- `z` represents the standardized input features.
- `w` represents the model coefficients.
- `b` represents the intercept.
- `P(y=1|z)` represents the predicted probability of the infected class.

The model produces probability outputs for the control and infected reference classes.

The current inference API accepts **normalized Day 3 signal values**, rather than raw readings from physical AWIS sensors.

### Evaluation

The historical Day 3 prediction workflow uses Leave-One-Out Cross-Validation (LOOCV) to generate out-of-fold predictions.

The project evaluates the experimental models using classification metrics such as:

- Accuracy
- Balanced accuracy
- Confusion matrix
- Precision
- Recall
- F1-score

These results are exploratory and should not be interpreted as evidence of clinical performance or generalization to human wounds.

## API Documentation

The backend API is documented separately in [`API.md`](API.md).

### Available Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | Backend health status |
| GET | `/scenarios` | Available simulation scenarios |
| GET | `/observation` | Retrieve historical observations |
| POST | `/inference` | Run machine learning inference |
| GET | `/history` | Retrieve inference history |
| DELETE | `/history` | Clear inference history |

For local development, the API uses:

```text
http://127.0.0.1:8090
```

Interactive API documentation is available at:

```text
http://127.0.0.1:8090/docs
```

## Technology Stack

**Frontend**
- React
- Vite
- Three.js

**Backend**
- Python
- FastAPI
- Uvicorn
- SQLite

**Machine Learning and Data Processing**
- scikit-learn
- Pandas
- NumPy
- Logistic Regression
- StandardScaler

**Visualization and Deployment**
- Spline 3D
- Vercel
- Cloudflare Tunnel

## Repository Structure

```text
awis/
├── assets/
│   └── spline/
├── backend/
├── frontend/
├── src/
├── API.md
└── .gitignore
```

The repository contains the frontend, backend, source code, 3D assets, and API documentation.

Research datasets and experimental artifacts may be maintained separately from the public application repository.

## Scientific Limitations

AWIS is currently an experimental research and software prototype. Its limitations include:

- The experimental dataset is based on mouse wound research, not human clinical data.
- The machine learning models have not been clinically validated.
- VOC and WVF records are not confirmed paired animal measurements.
- The current inference workflow uses normalized Day 3 values rather than direct physical sensor readings.
- Model probabilities are not calibrated clinical risks.
- Physical sensor integration and real-world wound monitoring have not yet been implemented.
- The proposed 3D bandage design has not been validated as a functioning medical device.

**AWIS does not diagnose wound infections, replace professional medical assessment, or provide clinical treatment recommendations.**

## Future Development

Potential future directions include:

- Physical integration of VOC and WVF sensing components.
- Evaluation using more diverse and appropriately paired datasets.
- Further model validation and calibration.
- Improved experimental reproducibility.
- Development and testing of the modular bandage hardware.
- Usability and safety evaluation before any real-world clinical application.

## Project Vision

AWIS explores a possible intersection between intelligent sensing, machine learning, and adaptive wound-care design.

Rather than presenting an unvalidated model as a medical solution, the project aims to establish a transparent experimental foundation that can be investigated, tested, and improved through further research.

---

**Project:** Adaptive Intelligent Smart Bandage (AWIS)  
**Status:** Experimental Research & Software Prototype  
**Developer:** Miyuki  
**Website:** https://awis.miyukirich.dev/  
**Repository:** https://github.com/miyuki-cell/awis

