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
        'pred_testing': pred_testing.tolist(),
        'hasil_prediksi': hasil_prediksi.tolist(),
        'evaluasi': {
            'MAE': round(mae, 2),
            'RMSE': round(rmse, 2),
            'MAPE': round(mape, 4)
        }
    }

def prediksi_des(data_training, data_testing, n_forecast):
    """
    Double Exponential Smoothing (Holt's method)
    """
    model = ExponentialSmoothing(
        data_training,
        trend='add',
        seasonal=None
    ).fit(optimized=True)
    
    # Prediksi untuk data testing
    pred_testing = model.forecast(len(data_testing))
    
    # Hitung evaluasi
    mae = mean_absolute_error(data_testing, pred_testing)
    rmse = np.sqrt(mean_squared_error(data_testing, pred_testing))
    mape = hitung_mape(data_testing, pred_testing)
    
    # Prediksi ke depan pakai semua data
    all_data = data_training + data_testing
    model_final = ExponentialSmoothing(
        all_data,
        trend='add',
        seasonal=None
    ).fit(optimized=True)
    hasil_prediksi = model_final.forecast(n_forecast)
    
    return {
        'metode': 'DES',
        'alpha': round(model_final.params['smoothing_level'], 4),
        'beta': round(model_final.params['smoothing_trend'], 4),
        'pred_testing': pred_testing.tolist(),
        'hasil_prediksi': hasil_prediksi.tolist(),
        'evaluasi': {
            'MAE': round(mae, 2),
            'RMSE': round(rmse, 2),
            'MAPE': round(mape, 4)
        }
    }