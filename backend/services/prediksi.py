import itertools
import numpy as np
from pmdarima import auto_arima
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from sklearn.metrics import mean_absolute_error, mean_squared_error

def hitung_mape(actual, predicted):
    actual, predicted = np.array(actual), np.array(predicted)
    return np.mean(np.abs((actual - predicted) / actual)) * 100

def prediksi_arima(data_training, data_testing, n_forecast):
    """
    data_training: list angka jumlah penduduk (14 periode)
    data_testing: list angka jumlah penduduk (4 periode) 
    n_forecast: jumlah periode yang ingin diprediksi ke depan
    """
    model = auto_arima(
        data_training,
        d=1,  
        seasonal=False,
        stepwise=True,
        suppress_warnings=True,
        error_action='ignore'
    )
    
    # Prediksi untuk data testing (evaluasi)
    pred_testing = model.predict(n_periods=len(data_testing))
    
    # Hitung evaluasi
    mae = mean_absolute_error(data_testing, pred_testing)
    rmse = np.sqrt(mean_squared_error(data_testing, pred_testing))
    mape = hitung_mape(data_testing, pred_testing)
    
    # Prediksi ke depan
    all_data = data_training + data_testing
    model_final = auto_arima(
        all_data,
        d=1, 
        seasonal=False,
        stepwise=True,
        suppress_warnings=True,
        error_action='ignore'
    )
    hasil_prediksi = model_final.predict(n_periods=n_forecast)
    
    return {
        'metode': 'ARIMA',
        'order': str(model.order),
        'order_final': str(model_final.order),
        'pred_testing': pred_testing.tolist(),
        'hasil_prediksi': hasil_prediksi.tolist(),
        'evaluasi': {
            'MAE': round(mae, 2),
            'RMSE': round(rmse, 2),
            'MAPE': round(mape, 4)
        }
    }

GRID = [round(x, 2) for x in np.arange(0.1, 1.0, 0.1)]   # 0.1 s.d. 0.9

def _cari_alpha_beta(data_training):
    """Grid search: pilih (alpha, beta) dengan SSE terkecil pada data training."""
    terbaik, sse_min = None, float('inf')
    for a, b in itertools.product(GRID, GRID):
        m = ExponentialSmoothing(data_training, trend='add', seasonal=None).fit(
            smoothing_level=a, smoothing_trend=b, optimized=False)
        if m.sse < sse_min:
            sse_min, terbaik = m.sse, (a, b)
    return terbaik

def _fit_des(data, a, b):
    return ExponentialSmoothing(data, trend='add', seasonal=None).fit(
        smoothing_level=a, smoothing_trend=b, optimized=False)

def prediksi_des(data_training, data_testing, n_forecast):
    a, b = _cari_alpha_beta(data_training)              # dicari di data training saja
    model = _fit_des(data_training, a, b)
    pred_testing = model.forecast(len(data_testing))

    mae = mean_absolute_error(data_testing, pred_testing)
    rmse = np.sqrt(mean_squared_error(data_testing, pred_testing))
    mape = hitung_mape(data_testing, pred_testing)

    all_data = data_training + data_testing
    a2, b2 = _cari_alpha_beta(all_data)                 # cari ulang untuk model akhir
    hasil_prediksi = _fit_des(all_data, a2, b2).forecast(n_forecast)

    return {
        'metode': 'DES',
        'alpha': a2, 'beta': b2,
        'pred_testing': pred_testing.tolist(),
        'hasil_prediksi': hasil_prediksi.tolist(),
        'evaluasi': {'MAE': round(mae, 2), 'RMSE': round(rmse, 2), 'MAPE': round(mape, 4)}
    }