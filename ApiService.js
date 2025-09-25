// ** MODIFIED: Toàn bộ file đã được tái cấu trúc để thêm logic thử lại (retry) một cách an toàn.

/**
 * Hàm nội bộ (helper) để thực hiện UrlFetchApp.fetch với cơ chế thử lại.
 * @param {string} url - URL của API.
 * @param {object} options - Các tùy chọn cho request (method, payload, etc.).
 * @param {object} settings - Đối tượng cài đặt người dùng để lấy maxRetries và retryDelaySeconds.
 * @returns {GoogleAppsScript.URL_Fetch.HTTPResponse} Đối tượng response nếu thành công.
 * @throws {Error} Ném lỗi nếu thất bại sau tất cả các lần thử.
 */
function fetchWithRetry_(url, options, settings) {
  // ++ ADDED: Lấy các tham số thử lại từ cài đặt
  const { maxRetries, retryDelaySeconds } = settings;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      Logger.log(`Đang gọi API, lần thử ${attempt}/${maxRetries}...`);
      const response = UrlFetchApp.fetch(url, options);

      // Kiểm tra status code, nếu là lỗi server (>=500) thì nên thử lại
      if (response.getResponseCode() >= 500) {
        throw new Error(`Server trả về lỗi: ${response.getResponseCode()}`);
      }

      Logger.log(`Gọi API thành công ở lần thử ${attempt}.`);
      return response; // Trả về response nếu thành công
    } catch (e) {
      Logger.log(`Lỗi khi gọi API lần thử ${attempt}: ${e.toString()}`);
      if (attempt >= maxRetries) {
        Logger.log(`Đã hết số lần thử lại. Ném lỗi ra ngoài.`);
        throw new Error(`Không thể kết nối tới API sau ${maxRetries} lần thử.`);
      }
      Logger.log(`Sẽ thử lại sau ${retryDelaySeconds} giây...`);
      Utilities.sleep(retryDelaySeconds * 1000);
    }
  }
}

/**
 * Lấy dữ liệu từ tất cả các trang lịch học với cài đặt tùy chỉnh và cơ chế thử lại.
 */
function fetchAllSchedulePages(settings, startDate) {
  Logger.log(
    `ApiService: Bắt đầu lấy lịch học. MSSV: ${settings.studentId}, Ngày BĐ: ${startDate}`,
  );
  let allEvents = [];
  try {
    // ** MODIFIED: Sử dụng hàm fetchWithRetry_ cho lần gọi đầu tiên
    const initialOptions = buildRequestOptions(1, settings, startDate);
    const initialResponse = fetchWithRetry_(API_URL, initialOptions, settings);
    const initialJson = JSON.parse(initialResponse.getContentText());

    if (!initialJson || !initialJson.data || initialJson.data.length < 3) {
      Logger.log(
        "ApiService: Lỗi - API trả về dữ liệu không đúng cấu trúc ở lần gọi đầu tiên.",
      );
      return [];
    }

    allEvents = allEvents.concat(initialJson.data[2]);
    const totalRecords = initialJson.data[1][0].TotalRecord;
    const totalPages = Math.ceil(
      totalRecords / (settings.pageSize || DEFAULT_PAGE_SIZE),
    );
    Logger.log(
      `ApiService: Tìm thấy tổng cộng ${totalRecords} buổi học, tương ứng ${totalPages} trang.`,
    );

    for (let page = 2; page <= totalPages; page++) {
      // ** MODIFIED: Sử dụng hàm fetchWithRetry_ cho các lần gọi tiếp theo
      const pageOptions = buildRequestOptions(page, settings, startDate);
      const pageResponse = fetchWithRetry_(API_URL, pageOptions, settings);
      const pageJson = JSON.parse(pageResponse.getContentText());
      if (pageJson && pageJson.data && pageJson.data.length >= 3) {
        allEvents = allEvents.concat(pageJson.data[2]);
      }
    }
    Logger.log(
      `ApiService: Hoàn tất. Đã lấy được tổng cộng ${allEvents.length} sự kiện.`,
    );
    return allEvents;
  } catch (e) {
    Logger.log(
      `ApiService: Lỗi nghiêm trọng khi lấy dữ liệu API: ${e.toString()}`,
    );
    return []; // Trả về mảng rỗng nếu có lỗi không thể phục hồi
  }
}

/**
 * Xây dựng các tùy chọn cho yêu cầu fetch với cài đặt tùy chỉnh.
 */
function buildRequestOptions(pageIndex, settings, startDate) {
  const payload = {
    StudentID: settings.studentId,
    Ngay: startDate,
    PageIndex: pageIndex,
    PageSize: settings.pageSize || DEFAULT_PAGE_SIZE,
  };
  // ** MODIFIED: Đổi PAGE_SIZE thành DEFAULT_PAGE_SIZE cho nhất quán
  return {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: false, // Để false để try...catch có thể bắt lỗi mạng
  };
}
