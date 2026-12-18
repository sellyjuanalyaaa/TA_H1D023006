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
        information_criterion='aic',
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
        information_criterion='aic',
        suppress_warnings=True,
        error_action='ignore'
    )
    hasil_prediksi = model_final.predict(n_periods=n_forecast)
    
    return {
        'metode': 'ARIMA',
        'order': str(model.order),
        'order_final': str(model_final.order),
        'orde': list(model_final.order),
        'aic': round(float(model_final.aic()), 4),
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


def evaluasi_cv(data, h=4, min_latih=10):
    """
    Time Series Cross-Validation (rolling origin / expanding window).
    Horizon uji h titik per fold; ukuran data latih mulai dari min_latih
    dan bertambah 1 titik tiap fold hingga len(data) - h.
    """
    series = list(data)
    n = len(series)
    if n < min_latih + h:
        raise ValueError(
            f'Data tidak cukup untuk Time Series Cross-Validation: ditemukan {n} periode, '
            f'minimal diperlukan {min_latih + h} periode ({min_latih} latih awal + {h} uji).'
        )

    per_fold = []
    arima_maes, arima_rmses, arima_mapes = [], [], []
    des_maes, des_rmses, des_mapes = [], [], []

    for n_latih in range(min_latih, n - h + 1):
        train = series[:n_latih]
        test = series[n_latih:n_latih + h]

        model_arima = auto_arima(
            train,
            d=1,
            seasonal=False,
            stepwise=True,
            information_criterion='aic',
            suppress_warnings=True,
            error_action='ignore'
        )
        pred_arima = model_arima.predict(n_periods=h)
        mae_a = float(mean_absolute_error(test, pred_arima))
        rmse_a = float(np.sqrt(mean_squared_error(test, pred_arima)))
        mape_a = float(hitung_mape(test, pred_arima))

        alpha, beta = _cari_alpha_beta(train)
        pred_des = _fit_des(train, alpha, beta).forecast(h)
        mae_d = float(mean_absolute_error(test, pred_des))
        rmse_d = float(np.sqrt(mean_squared_error(test, pred_des)))
        mape_d = float(hitung_mape(test, pred_des))

        arima_maes.append(mae_a)
        arima_rmses.append(rmse_a)
        arima_mapes.append(mape_a)
        des_maes.append(mae_d)
        des_rmses.append(rmse_d)
        des_mapes.append(mape_d)

        per_fold.append({
            'fold': len(per_fold) + 1,
            'n_latih': n_latih,
            'n_uji': h,
            'orde_arima': str(model_arima.order),
            'alpha': alpha,
            'beta': beta,
            'ARIMA': {
                'MAE': round(mae_a, 2),
                'RMSE': round(rmse_a, 2),
                'MAPE': round(mape_a, 4),
            },
            'DES': {
                'MAE': round(mae_d, 2),
                'RMSE': round(rmse_d, 2),
                'MAPE': round(mape_d, 4),
            },
        })

    avg_arima = {
        'MAE': round(float(np.mean(arima_maes)), 2),
        'RMSE': round(float(np.mean(arima_rmses)), 2),
        'MAPE': round(float(np.mean(arima_mapes)), 4),
    }
    avg_des = {
        'MAE': round(float(np.mean(des_maes)), 2),
        'RMSE': round(float(np.mean(des_rmses)), 2),
        'MAPE': round(float(np.mean(des_mapes)), 4),
    }
    model_terbaik = 'ARIMA' if avg_arima['MAPE'] <= avg_des['MAPE'] else 'DES'

    return {
        'jumlah_fold': len(per_fold),
        'horizon': h,
        'min_latih': min_latih,
        'per_fold': per_fold,
        'rata_rata': {
            'ARIMA': avg_arima,
            'DES': avg_des,
        },
        'model_terbaik': model_terbaik,
    }